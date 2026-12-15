import importlib.util
import tempfile
import unittest
from pathlib import Path

SPEC = importlib.util.spec_from_file_location('email_register', Path(__file__).with_name('email_register.py'))
tool = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(tool)


class RegisterTests(unittest.TestCase):
    def row(self, **changes):
        return dict(message_id='id-1', received_at='2026-12-14T09:00:00+08:00',
                    sender='OMAR@example.com', subject='Review invoice', request_type='invoice',
                    state='waiting', due_date='2026-12-16', **{}) | changes

    def test_normalises_timezone_and_routes(self):
        accepted, _, _ = tool.process([self.row()])
        self.assertEqual(accepted[0]['received_at'], '2026-12-14T01:00:00+00:00')
        self.assertEqual(accepted[0]['owner'], 'Finance')

    def test_exact_duplicate_keeps_one(self):
        a, r, d = tool.process([self.row(), self.row(sender='omar@example.com')])
        self.assertEqual((len(a), len(r), len(d)), (1, 0, 1))

    def test_conflicting_duplicate_is_reviewed(self):
        a, r, d = tool.process([self.row(), self.row(subject='Different request')])
        self.assertEqual((len(a), len(r), len(d)), (1, 1, 0))

    def test_missing_timezone_and_followup_are_rejected(self):
        for row in [self.row(received_at='2026-12-14T09:00:00'), self.row(due_date='')]:
            self.assertEqual(len(tool.process([row])[1]), 1)

    def test_formula_like_text_is_escaped(self):
        self.assertEqual(tool.cell(' =SUM(A1:A4)'), "' =SUM(A1:A4)")
        self.assertEqual(tool.cell('Normal subject'), 'Normal subject')

    def test_sample_counts_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as temp:
            source = Path(__file__).with_name('sample-emails.csv')
            before = source.read_bytes()
            out = Path(temp) / 'run'
            summary = tool.run(source, out)
            self.assertEqual((summary['input_rows'], summary['accepted'], summary['duplicates'], summary['rejected']), (8, 4, 1, 3))
            with self.assertRaises(FileExistsError):
                tool.run(source, out)
            self.assertEqual(source.read_bytes(), before)


if __name__ == '__main__':
    unittest.main()
