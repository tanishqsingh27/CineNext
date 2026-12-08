import {useState} from 'react';
import type {Seat, SeatMap} from '../lib/types';
import {money} from '../lib/format';
import {suggestSeats,splitCost} from '../lib/seat-planner';

export function SeatPlanner({map,selected,disabled,onSelect}:{map:SeatMap;selected:Seat[];disabled:boolean;onSelect:(seats:Seat[])=>void}) {
  const [count,setCount]=useState(2),[budget,setBudget]=useState(''),[preference,setPreference]=useState<'centre'|'budget'>('centre'),[message,setMessage]=useState(''),[people,setPeople]=useState(2);
  const total=selected.reduce((sum,seat)=>sum+seat.pricePaise,0);
  function suggest(){
    const limit=budget.trim()===''?Infinity:Math.round(Number(budget)*100);
    if(!Number.isFinite(limit)&&limit!==Infinity||limit<0){setMessage('Enter a valid total budget.');return;}
    const result=suggestSeats(map,count,limit,preference);
    if(!result.length){setMessage('No adjacent group fits these preferences. Try fewer seats or a larger budget.');return;}
    onSelect(result);setMessage('Suggested seats selected. Review them below before continuing.');
  }
  return <section className="group-planner" aria-label="Group seat planner">
    <h3>Plan your group</h3><p>Find seats together within your total ticket budget. Suggestions stay on one side of the aisle.</p>
    <div className="planner-fields">
      <label>Group size<select value={count} disabled={disabled} onChange={e=>setCount(Number(e.target.value))}>{Array.from({length:8},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label>
      <label>Total budget (₹)<input type="number" min="0" step="0.01" placeholder="No limit" value={budget} disabled={disabled} onChange={e=>setBudget(e.target.value)}/></label>
      <label>Priority<select value={preference} disabled={disabled} onChange={e=>setPreference(e.target.value as 'centre'|'budget')}><option value="centre">Near the centre</option><option value="budget">Lowest price</option></select></label>
      <button className="button secondary" disabled={disabled} onClick={suggest}>Find seats together</button>
    </div>
    <p role="status">{message}</p>
    {selected.length>0&&<div><label>Split ticket cost between <select aria-label="Split between" value={people} onChange={e=>setPeople(Number(e.target.value))}>{Array.from({length:8},(_,i)=><option key={i} value={i+1}>{i+1} people</option>)}</select></label><p>{splitCost(total,people).map((amount,i)=><span key={i}>Person {i+1}: {money(amount)}{i<people-1?' · ':''}</span>)}</p><small>Planning estimate only. One person completes the booking payment; this does not collect money from friends.</small></div>}
  </section>;
}
