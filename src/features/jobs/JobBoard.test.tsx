import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {afterEach,it,expect,vi} from 'vitest';
import JobBoard from './JobBoard';
import {fetchJobPage} from './jobPages';
vi.mock('./jobPages',()=>({fetchJobPage:vi.fn()}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('navigates pages and resets the cursor when filters change',async()=>{
 const api=vi.mocked(fetchJobPage);
 api.mockImplementation(async params=>({items:[{id:params?.cursor?'second':'first',customer:{name:params?.cursor?'Second client':'First client'}}],hasMore:!params?.cursor,nextCursor:params?.cursor?undefined:'next'}));
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 render(<QueryClientProvider client={client}><JobBoard/></QueryClientProvider>);
 await screen.findByText('First client');
 fireEvent.click(screen.getByRole('button',{name:'Next jobs'}));
 await screen.findByText('Second client');
 expect(api.mock.calls.some(([p])=>p?.cursor==='next')).toBe(true);
 fireEvent.change(screen.getByLabelText('Job status'),{target:{value:'scheduled'}});
 await waitFor(()=>expect(api.mock.calls.at(-1)?.[0]).toMatchObject({status:'scheduled',cursor:undefined}));
 client.clear();
});
it('shows a retry action on load failure',async()=>{
 vi.mocked(fetchJobPage).mockRejectedValue(new Error('offline'));
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 render(<QueryClientProvider client={client}><JobBoard/></QueryClientProvider>);
 await screen.findByRole('button',{name:'Try again'});client.clear();
});
