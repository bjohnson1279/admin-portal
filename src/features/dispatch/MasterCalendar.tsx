import { useCallback, useEffect, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import {fetchCalendarPages} from '../jobs/jobPages';

interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  status: string;
  color: string;
}

export default function MasterCalendar() {
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const active=useRef<AbortController>();
  useEffect(()=>()=>active.current?.abort(),[]);
  const load=useCallback((range:{startStr:string;endStr:string},success:(events:CalendarEvent[])=>void,failure:(error:Error)=>void)=>{
    active.current?.abort();const controller=new AbortController();active.current=controller;
    setLoading(true);setError(null);
    void fetchCalendarPages(range,{},controller.signal).then(events=>{if(!controller.signal.aborted)success(events);}).catch(error=>{
      if(!controller.signal.aborted){setError(error instanceof Error?error.message:'Failed to load calendar events. Please try again.');failure(error);}
    }).finally(()=>{if(active.current===controller)setLoading(false);});
  },[]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Master Schedule</h2>
          <p className="text-gray-500">Overview of all recurring and one-time service visits</p>
        </div>
        <div className="flex gap-4">
          <div className="flex items-center gap-2 text-sm">
            <div className="w-3 h-3 rounded-full bg-blue-500"></div> Draft/Scheduled
          </div>
          <div className="flex items-center gap-2 text-sm">
            <div className="w-3 h-3 rounded-full bg-amber-500"></div> In Progress
          </div>
          <div className="flex items-center gap-2 text-sm">
            <div className="w-3 h-3 rounded-full bg-emerald-500"></div> Completed
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 p-4 rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        {loading && <p role="status">Loading calendar events...</p>}
          <div className="h-[700px]">
            <FullCalendar
              plugins={[dayGridPlugin]}
              initialView="dayGridMonth"
              events={load}
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,dayGridWeek,dayGridDay'
              }}
              height="100%"
              eventTimeFormat={{
                hour: 'numeric',
                minute: '2-digit',
                meridiem: 'short'
              }}
              displayEventEnd={true}
              eventClick={(info) => {
                alert(`Event: ${info.event.title}\nStatus: ${info.event.extendedProps.status}`);
              }}
            />
          </div>
      </div>
    </div>
  );
}
