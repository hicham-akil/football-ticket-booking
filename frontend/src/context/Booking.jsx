import React,{createContext,useContext,useState} from 'react';
import {useAuth} from './Auth';
const C=createContext();export const useBooking=()=>useContext(C);
export function BookingProvider({children}){const {user}=useAuth();return <Scoped key={user?.id??'visitor'} id={user?.id}>{children}</Scoped>}
function Scoped({id,children}){const key='footpass.booking.'+id;const [booking,set]=useState(()=>{try{return id?JSON.parse(sessionStorage.getItem(key)||'null'):null}catch{return null}});function setBooking(value){set(value);if(id){value?sessionStorage.setItem(key,JSON.stringify(value)):sessionStorage.removeItem(key)}}return <C.Provider value={{booking,setBooking}}>{children}</C.Provider>}
