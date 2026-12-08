import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Link} from 'react-router-dom';
import {api,errorMessage} from '../lib/api';
import {useSession} from '../lib/session';
type Entry={id:string;movieTitle:string;theatreName:string;status:string;position:number;bookingId:string|null};
export function JoinWaitlist({showId}:{showId:string}){
 const user=useSession(s=>s.user),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function join(){setBusy(true);try{const {data}=await api.post<Entry>('/showtimes/'+showId+'/waitlist');setMessage(data.status==='CONFIRMED'?'Your queue ticket is already confirmed.': 'You are in the queue at position '+data.position+'.');}catch(e){setMessage(errorMessage(e));}finally{setBusy(false);}}
 return <section className="group-planner"><h3>Sold out? Join the ticket queue</h3><p>One ticket per person for this show. Cancelled seats are automatically confirmed in queue order. The queue closes 30 minutes before the show.</p>{user?<><label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I accept any released seat at its listed price and authorize automatic simulated payment. No real money is charged.</label><button className="button secondary" disabled={!consent||busy} onClick={()=>void join()}>{busy?'Joining…':'Join queue for one ticket'}</button></>:<Link to="/login">Sign in to join the queue</Link>}<p role="status">{message}</p><Link to="/bookings">Manage queue in My tickets</Link></section>;
}
export function Waitlist(){
 const user=useSession(s=>s.user),client=useQueryClient(),[error,setError]=useState(''),[busy,setBusy]=useState('');
 const query=useQuery({queryKey:['waitlist',user?.id],enabled:!!user,queryFn:async()=>(await api.get<Entry[]>('/waitlist')).data,refetchInterval:5000});
 async function leave(id:string){setBusy(id);setError('');try{await api.delete('/waitlist/'+id);await client.invalidateQueries({queryKey:['waitlist']});}catch(e){setError(errorMessage(e));}finally{setBusy('');}}
 if(query.isPending)return <p role="status">Checking your ticket queue…</p>;
 if(query.isError)return <p role="alert">Could not load the queue. <button onClick={()=>void query.refetch()}>Retry</button></p>;
 if(!query.data?.length)return null;
 return <section className="group-planner"><h2>Your ticket queue</h2>{error&&<p role="alert">{error}</p>}{query.data.map(e=><article key={e.id}><h3>{e.movieTitle} · {e.theatreName}</h3><p>{e.status==='WAITING'?'Waiting · position '+e.position:e.status}</p>{e.status==='WAITING'&&<button className="button secondary" disabled={!!busy} onClick={()=>void leave(e.id)}>Leave queue</button>}{e.bookingId&&<Link to={'/bookings/'+e.bookingId}>View allocated ticket</Link>}</article>)}</section>;
}
