"""Build a reviewable email register from a CSV export. Python 3.10+, no packages.

Reads metadata only. Does not connect to email, send messages or modify inputs.
Usage: python email_register.py --input sample-emails.csv --out my-run
"""
import argparse
import csv
import json
from datetime import datetime, timezone
from pathlib import Path
import re

REQUIRED = ('message_id', 'received_at', 'sender', 'subject', 'request_type', 'state', 'due_date')
ROUTES = {'invoice': 'Finance', 'campaign': 'Marketing', 'access': 'Technical', 'general': 'Operations'}
STATES = {'action': 'Action', 'waiting': 'Waiting', 'reference': 'Reference'}


def cell(value):
    """Keep exported text from becoming a formula when opened in a spreadsheet."""
    text = str(value)
    return "'" + text if text.lstrip().startswith(('=', '+', '-', '@')) else text


def normalise(raw):
    row = {key: (raw.get(key) or '').strip() for key in REQUIRED}
    if not row['message_id']:
        raise ValueError('Missing message_id')
    if not re.fullmatch(r'[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+', row['sender']):
        raise ValueError('Missing or malformed sender address')
    if not row['subject']:
        raise ValueError('Missing subject')
    try:
        stamp = datetime.fromisoformat(row['received_at'].replace('Z', '+00:00'))
    except ValueError:
        raise ValueError('Invalid received_at; use ISO 8601 with timezone') from None
    if stamp.tzinfo is None:
        raise ValueError('received_at must include a timezone')
    row['received_at'] = stamp.astimezone(timezone.utc).isoformat()
    row['sender'] = row['sender'].lower()
    if row['state'] not in STATES:
        raise ValueError('Unknown state; use action, waiting or reference')
    if row['request_type'] not in ROUTES:
        raise ValueError('Unknown request_type; routing needs review')
    if row['state'] != 'reference' and not row['due_date']:
        raise ValueError('Action and waiting items need a due / follow-up date')
    if row['due_date']:
        try:
            datetime.strptime(row['due_date'], '%Y-%m-%d')
        except ValueError:
            raise ValueError('Invalid due_date; use YYYY-MM-DD') from None
    return row


def process(rows):
    accepted, rejected, duplicates, seen = [], [], [], {}
    for line, raw in enumerate(rows, start=2):
        try:
            row = normalise(raw)
        except ValueError as error:
            rejected.append({'source_line': line, 'message_id': raw.get('message_id', ''), 'reason': str(error)})
            continue
        key = row['message_id']
        if key in seen:
            if seen[key] == row:
                duplicates.append({'source_line': line, 'message_id': key, 'reason': 'Exact normalised duplicate; first valid row retained'})
            else:
                rejected.append({'source_line': line, 'message_id': key, 'reason': 'Conflicting duplicate ID; manual review required'})
            continue
        seen[key] = row
        accepted.append({**row, 'owner': ROUTES[row['request_type']], 'label': STATES[row['state']]})
    return accepted, rejected, duplicates


def write_csv(path, fields, rows):
    with path.open('w', encoding='utf-8-sig', newline='') as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        writer.writerows({key: cell(row.get(key, '')) for key in fields} for row in rows)


def run(source, destination):
    source, destination = Path(source), Path(destination)
    with source.open(encoding='utf-8-sig', newline='') as handle:
        reader = csv.DictReader(handle)
        fields = reader.fieldnames or []
        if len(fields) != len(set(fields)) or not set(REQUIRED).issubset(fields):
            raise ValueError('CSV needs unique headers including: ' + ', '.join(REQUIRED))
        rows = list(reader)
    accepted, rejected, duplicates = process(rows)
    # Fresh output directory only: repeated runs cannot silently replace a review.
    destination.mkdir(parents=True, exist_ok=False)
    write_csv(destination / 'register.csv', [*REQUIRED, 'owner', 'label'], accepted)
    write_csv(destination / 'rejected.csv', ['source_line', 'message_id', 'reason'], rejected)
    write_csv(destination / 'duplicates.csv', ['source_line', 'message_id', 'reason'], duplicates)
    summary = {'input_rows': len(rows), 'accepted': len(accepted), 'duplicates': len(duplicates),
               'rejected': len(rejected), 'action_items': sum(r['state'] == 'action' for r in accepted),
               'waiting_items': sum(r['state'] == 'waiting' for r in accepted),
               'reference_items': sum(r['state'] == 'reference' for r in accepted)}
    assert summary['input_rows'] == summary['accepted'] + summary['duplicates'] + summary['rejected']
    (destination / 'summary.json').write_text(json.dumps(summary, indent=2) + '\n', encoding='utf-8')
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path, help='New output directory; must not already exist')
    args = parser.parse_args()
    try:
        summary = run(args.input, args.out)
    except (OSError, ValueError) as error:
        parser.exit(1, f'Import stopped: {error}\n')
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
