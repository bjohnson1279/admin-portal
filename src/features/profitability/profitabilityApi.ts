import { apiFetch } from '../../auth/apiClient';
export const profitabilityToken=()=>sessionStorage.getItem('crm_access_token');
export class ProfitabilityError extends Error {constructor(public status:number,message:string){super(message);}}
const base=((import.meta as unknown as {env:Record<string,string>}).env.VITE_API_BASE_URL||'/api/v1').replace(/\/$/,'')+'/profitability';
export async function profitabilityApi<T>(path:string,body?:unknown):Promise<T>{
 const token=profitabilityToken();if(!token)throw new ProfitabilityError(401,'Sign in through your organization to review job costs.');
 let response:Response;try{response=await apiFetch(base+path,{cache:'no-store',method:body===undefined?'GET':'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});}catch{throw new ProfitabilityError(0,'Connection interrupted. Your action is not confirmed; retry when connected.');}
 if(profitabilityToken()!==token)throw new ProfitabilityError(401,'Your session changed. Reload the cost workspace.');
 let value:any;try{value=await response.json();}catch{throw new ProfitabilityError(0,'Response could not be confirmed. Retry the same action.');}
 if(!response.ok)throw new ProfitabilityError(response.status,value.error||value.detail||'Profitability request failed.');return value as T;
}
