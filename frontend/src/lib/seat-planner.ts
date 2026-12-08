import type { SeatMap, Seat } from './types';

/** Never cross the visual centre aisle or bridge unavailable/missing seats. */
export function suggestSeats(map: SeatMap, count: number, budgetPaise: number, preference: 'centre'|'budget'): Seat[] {
  if (!Number.isInteger(count) || count < 1 || count > 8 || budgetPaise < 0) return [];
  const candidates: { seats: Seat[]; cost: number; score: number }[] = [];
  map.rows.forEach((row, rowIndex) => {
    const aisle = Math.floor(row.seats.length / 2);
    for (let start=0; start+count<=row.seats.length; start++) {
      if (start < aisle && start+count > aisle) continue;
      const seats=row.seats.slice(start,start+count);
      if (seats.some((seat,i)=>seat.status!=='AVAILABLE'||(i>0&&seat.number!==seats[i-1].number+1))) continue;
      const cost=seats.reduce((sum,seat)=>sum+seat.pricePaise,0);
      if(cost>budgetPaise) continue;
      const score=Math.abs(start+(count-1)/2-(row.seats.length-1)/2)+Math.abs(rowIndex-(map.rows.length-1)*0.6);
      candidates.push({seats,cost,score});
    }
  });
  candidates.sort((a,b)=>preference==='budget'?a.cost-b.cost||a.score-b.score:a.score-b.score||a.cost-b.cost);
  return candidates[0]?.seats??[];
}

export function splitCost(totalPaise:number, people:number):number[] {
  if(!Number.isSafeInteger(totalPaise)||totalPaise<0||!Number.isInteger(people)||people<1||people>8) return [];
  return Array.from({length:people},(_,i)=>Math.floor(totalPaise/people)+(i<totalPaise%people?1:0));
}
