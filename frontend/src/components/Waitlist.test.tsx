import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach,it,expect,vi} from 'vitest';
import {JoinWaitlist,Waitlist} from './Waitlist';
import {api} from '../lib/api';
vi.mock('../lib/api',()=>({api:{post:vi.fn(),get:vi.fn(),delete:vi.fn()},errorMessage:()=> 'Request failed'}));
vi.mock('../lib/session',()=>({useSession:(select:(s:unknown)=>unknown)=>select({user:{id:'customer'}})}));
function mount(node:React.ReactNode){return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><MemoryRouter>{node}</MemoryRouter></QueryClientProvider>);}
beforeEach(()=>vi.clearAllMocks());
it('requires explicit consent before automatic simulated confirmation',async()=>{
 vi.mocked(api.post).mockResolvedValue({data:{status:'WAITING',position:2}});
 mount(<JoinWaitlist showId="sold-out"/>);
 expect(screen.getByRole('button',{name:'Join queue for one ticket'})).toBeDisabled();
 fireEvent.click(screen.getByRole('checkbox'));
 fireEvent.click(screen.getByRole('button',{name:'Join queue for one ticket'}));
 await screen.findByText('You are in the queue at position 2.');
 expect(api.post).toHaveBeenCalledWith('/showtimes/sold-out/waitlist');
});
it('allows leaving a waiting entry and links automatic confirmations',async()=>{
 vi.mocked(api.get).mockResolvedValue({data:[{id:'q',movieTitle:'Film',theatreName:'Cinema',status:'WAITING',position:1},{id:'q2',movieTitle:'Other',theatreName:'Cinema',status:'CONFIRMED',bookingId:'ticket'}]});
 vi.mocked(api.delete).mockResolvedValue({});
 mount(<Waitlist/>);
 fireEvent.click(await screen.findByRole('button',{name:'Leave queue'}));
 await waitFor(()=>expect(api.delete).toHaveBeenCalledWith('/waitlist/q'));
 expect(screen.getByRole('link',{name:'View allocated ticket'})).toHaveAttribute('href','/bookings/ticket');
});
