import { apiPatch } from "@/lib/apiFetch";

export async function fecthCancelStops(stopId: string){
    apiPatch(`delivery-stop/cancel/${stopId}`)
}