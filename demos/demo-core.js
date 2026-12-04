/* Original demo logic. Fictional data; no network, storage or messaging. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DemoCore=api;})(typeof window!=='undefined'?window:this,function(){
  'use strict';
  const day=86400000;
  const midnight=s=>Date.parse(s+'T00:00:00Z');
  const money=n=>Math.round((n+Number.EPSILON)*100)/100;
  function report(data,filters){
    const from=filters.from||data.metadata.dateWindow.start,to=filters.to||data.metadata.dateWindow.end;
    const start=midnight(from),end=midnight(to);
    if(!Number.isFinite(start)||!Number.isFinite(end)||start>end)return {error:'Choose a valid date window with From on or before Through.',rows:[],spend:0,statuses:{},leads:0,paidLeads:0,enrolled:0,rate:null,cpl:null};
    const match=r=>(!filters.location||filters.location==='all'||r.location===filters.location)&&(!filters.channel||filters.channel==='all'||r.channel===filters.channel);
    const rows=data.leads.filter(r=>r.date>=from&&r.date<=to&&match(r));
    let spend=0;
    for(const r of data.spend){if(!match(r))continue;const a=midnight(r.week),b=a+6*day;const overlap=Math.max(0,(Math.min(end,b)-Math.max(start,a))/day+1);spend+=r.spend*overlap/7;}
    const statuses={};for(const r of rows)statuses[r.status]=(statuses[r.status]||0)+1;
    const paidLeads=rows.filter(r=>r.channel==='Meta Ads'||r.channel==='Google Ads').length;
    const enrolled=rows.filter(r=>r.status==='Enrolled').length;
    return {rows,spend:money(spend),statuses,leads:rows.length,paidLeads,enrolled,rate:rows.length?enrolled/rows.length:null,cpl:paidLeads?spend/paidLeads:null};
  }
  function freshSync(){return {records:{A:{id:'A',name:'Alex Sample',status:'New',revision:1},B:{id:'B',name:'Blair Sample',status:'Scheduled',revision:1},C:{id:'C',name:'Casey Sample',status:'New',revision:1}},revisions:{A:1,B:1,C:1}};}
  const syncBatch=[{id:'A',name:'Alex Sample',status:'Enrolled',revision:2},{id:'D',name:'Drew Sample',status:'New',revision:1},{id:'D',name:'Drew Sample',status:'New',revision:1},{id:'B',deleted:true,revision:2},{id:'E',name:'',status:'New',revision:1},{id:'A',name:'Alex Sample',status:'New',revision:1}];
  function sync(input,batch){
    const state=JSON.parse(JSON.stringify(input)),log=[],stats={inserted:0,updated:0,deleted:0,skipped:0,rejected:0};
    for(const r of batch){
      if(!r.id||!Number.isInteger(r.revision)||r.revision<1||(!r.deleted&&(!r.name||!r.name.trim()||!['New','Scheduled','Enrolled'].includes(r.status)))){stats.rejected++;log.push('Rejected '+(r.id||'(missing ID)')+': invalid name, status or revision.');continue;}
      if((state.revisions[r.id]||0)>=r.revision){stats.skipped++;log.push('Skipped '+r.id+': revision '+r.revision+' is already applied or stale.');continue;}
      state.revisions[r.id]=r.revision;
      if(r.deleted){if(state.records[r.id]){delete state.records[r.id];stats.deleted++;log.push('Deleted '+r.id+'; retained revision tombstone.');}else{stats.skipped++;log.push('Skipped '+r.id+': already absent; retained deletion revision.');}continue;}
      const existed=Boolean(state.records[r.id]);state.records[r.id]={id:r.id,name:r.name.trim(),status:r.status,revision:r.revision};stats[existed?'updated':'inserted']++;log.push((existed?'Updated ':'Inserted ')+r.id+' at revision '+r.revision+'.');
    }
    return {state,stats,log};
  }
  function youtube(rows,week,channel){
    const selected=rows.filter(r=>r.week===week&&(channel==='all'||r.channel===channel));
    const total=selected.reduce((a,r)=>({views:a.views+r.views,watchMinutes:a.watchMinutes+r.watchMinutes,impressions:a.impressions+r.impressions,clicks:a.clicks+r.clicks}),{views:0,watchMinutes:0,impressions:0,clicks:0});
    return {...total,rows:selected,watchHours:total.watchMinutes/60,averageMinutes:total.views?total.watchMinutes/total.views:null,ctr:total.impressions?total.clicks/total.impressions:null};
  }
  function shift(clockIn,clockOut,breakInput,rateInput){
    if(!clockIn||!clockOut)return {error:'Review needed: both clock-in and clock-out are required.'};
    const parse=s=>{const n=Date.parse(s+'Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,16)===s?n:NaN;};
    const start=parse(clockIn),end=parse(clockOut),breakMinutes=Number(breakInput),rate=Number(rateInput);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return {error:'Review needed: clock-out must be a valid date after clock-in.'};
    const elapsed=(end-start)/60000;
    if(elapsed>1440)return {error:'Review needed: shifts longer than 24 hours are not estimated by this example.'};
    if(breakInput===''||!Number.isInteger(breakMinutes)||breakMinutes<0||breakMinutes>elapsed)return {error:'Review needed: break minutes must be a whole number between zero and elapsed shift minutes.'};
    if(rateInput===''||!Number.isFinite(rate)||rate<0)return {error:'Review needed: enter a non-negative sample hourly rate.'};
    const hours=(elapsed-breakMinutes)/60;
    return {elapsedMinutes:elapsed,breakMinutes,hours,pay:money(hours*rate)};
  }
  function route(input,seen){
    const name=String(input.name||'').trim(),email=String(input.email||'').trim().toLowerCase(),interest=input.interest;
    const log=['Captured a fictional enquiry.'];
    if(!name||name.length>80||email.length>120||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['reporting','automation','campaigns'].includes(interest))return {status:'rejected',log:[...log,'Rejected: check the name, email and service selection.']};
    log.push('Validated required fields; normalised email.');
    if(seen.has(email))return {status:'duplicate',email,log:[...log,'Duplicate found. Existing enquiry preserved; no second task created.']};
    const team={reporting:'Data & Reporting',automation:'Workflow Operations',campaigns:'Campaign Operations'}[interest];
    seen.add(email);
    return {status:'accepted',record:{name,email,interest,team,task:'Review enquiry and agree next steps'},log:[...log,'No previous enquiry matched this email.','Assigned to '+team+'.','Created a local follow-up task and execution record.']};
  }
  return {report,freshSync,syncBatch,sync,youtube,shift,route};
});
