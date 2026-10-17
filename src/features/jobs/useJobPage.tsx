import {useState,useEffect} from 'react';
import {useQuery} from '@tanstack/react-query';
import {fetchJobPage} from './jobPages';

export function useJobPage(scope:string,params:Record<string,unknown>={}) {
  const key=JSON.stringify(params);
  const [position,setPosition]=useState<{filter:string;stack:(string|undefined)[]}>({filter:key,stack:[undefined]});
  useEffect(()=>setPosition({filter:key,stack:[undefined]}),[key]);
  const stack=position.filter===key?position.stack:[undefined];
  const query=useQuery({queryKey:['jobs',scope,key,stack[stack.length-1]],queryFn:({signal})=>fetchJobPage({...params,cursor:stack[stack.length-1]},signal)});
  return {...query,jobs:query.data?.items??[],page:stack.length,
    previous:()=>setPosition({filter:key,stack:stack.slice(0,-1)}),
    next:()=>{if(query.data?.hasMore&&query.data.nextCursor)setPosition({filter:key,stack:[...stack,query.data.nextCursor]});}};
}

export function JobPageControls({result}:{result:ReturnType<typeof useJobPage>}) {
  return <div className="flex items-center gap-4 py-3" aria-label="Job pagination">
    <button disabled={result.isFetching||result.page===1} onClick={result.previous}>Previous jobs</button>
    <span role="status">Page {result.page} · {result.jobs.length} jobs</span>
    <button disabled={result.isFetching||!result.data?.hasMore} onClick={result.next}>Next jobs</button>
    {result.error&&<p role="alert">Failed to load jobs. <button onClick={()=>void result.refetch()}>Try again</button></p>}
  </div>;
}
