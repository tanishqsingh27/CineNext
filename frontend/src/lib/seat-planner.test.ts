import {describe,it,expect} from 'vitest';
import {suggestSeats,splitCost} from './seat-planner';
import type {SeatMap} from './types';
const map:SeatMap={showtimeId:'s',screenLabel:'Screen',currency:'INR',rows:[{label:'A',seats:Array.from({length:8},(_,i)=>({id:String(i),label:'A'+i,row:'A',number:i+1,category:'Standard',pricePaise:10000,status:'AVAILABLE',accessible:false}))}]};
describe('group planning',()=>{
 it('never crosses the aisle',()=>expect(suggestSeats(map,5,Infinity,'centre')).toEqual([]));
 it('honours the whole group budget',()=>expect(suggestSeats(map,2,19999,'budget')).toEqual([]));
 it('does not bridge booked seats',()=>{const m=structuredClone(map);m.rows[0].seats[1].status='BOOKED';expect(suggestSeats(m,4,Infinity,'centre').map(s=>s.number)).toEqual([5,6,7,8]);});
 it('selects a group and rejects invalid sizes',()=>{expect(suggestSeats(map,2,20000,'budget')).toHaveLength(2);expect(suggestSeats(map,9,Infinity,'centre')).toEqual([]);});
 it('splits every paise without losing money',()=>{expect(splitCost(10000,3)).toEqual([3334,3333,3333]);expect(splitCost(0,2)).toEqual([0,0]);});
});
