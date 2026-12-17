import { motion } from 'framer-motion';

const F = { repeat: Infinity, ease: 'easeInOut' as const };

function FoundingScene() {
  return <svg viewBox="0 0 220 130" className="h-auto w-full">
    {[...Array(10)].map((_,i)=><motion.line key={i} x1="110" y1="48" x2={110+46*Math.cos(i*Math.PI/5)} y2={48+46*Math.sin(i*Math.PI/5)} stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round" animate={{opacity:[.1,.9,.1]}} transition={{...F,duration:2.4,delay:i*.2}}/>)}
    <motion.circle cx="110" cy="48" r="14" fill="#fbbf24" animate={{r:[13,16,13]}} transition={{...F,duration:2.4}}/>
    {[{x:76,w:12,h:32},{x:92,w:13,h:42},{x:108,w:15,h:52},{x:127,w:12,h:36}].map((b,i)=><motion.rect key={i} x={b.x} y={104-b.h} width={b.w} height={b.h} rx="1.5" fill={i%2?'#38bdf8':'#22d3ee'} animate={{opacity:[.6,1,.6]}} transition={{...F,duration:2,delay:i*.35}}/>)}
    <rect x="68" y="104" width="80" height="4" rx="1" fill="#475569"/><motion.path d="M108 50 l22 5 l-22 6 z" fill="#ef4444" animate={{rotate:[0,5,0]}} style={{transformOrigin:'108px 50px'}} transition={{...F,duration:1.6}}/>
  </svg>;
}
function GrowthScene() {
  const bars=[22,38,55,74,96];
  return <svg viewBox="0 0 220 130" className="h-auto w-full">
    {bars.map((h,i)=><motion.rect key={i} x={30+i*36} y={110-h} width="18" height={h} rx="2" fill="#38bdf8" animate={{scaleY:[.82,1,.82]}} style={{transformOrigin:`${39+i*36}px 110px`}} transition={{...F,duration:2.2,delay:i*.3}}/>)}
    <motion.polyline points="20,112 60,80 100,92 140,45 200,15" fill="none" stroke="#34d399" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" animate={{pathLength:[0,1],opacity:[.4,1,1]}} transition={{duration:3,repeat:Infinity,repeatDelay:1}}/><rect x="14" y="110" width="192" height="3" rx="1.5" fill="#475569"/>
  </svg>;
}
function TechnologyScene() {
  const traces=['M10 30 H70 V65 H120 V100 H210','M10 100 H50 V40 H160 V25 H210','M10 65 H30 V20 H90 V115 H210'];
  const nodes:[[number,number],[number,number],[number,number],[number,number],[number,number],[number,number]]=[[210,100],[210,25],[210,115],[70,30],[50,100],[30,65]];
  return <svg viewBox="0 0 220 130" className="h-auto w-full">{traces.map((d,i)=><g key={i}><path d={d} fill="none" stroke="#0ea5e9" strokeOpacity=".4" strokeWidth="1.5"/><motion.path d={d} fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="6 60" animate={{strokeDashoffset:[0,-66]}} transition={{duration:1.8,repeat:Infinity,delay:i*.4,ease:'linear'}}/></g>)}{nodes.map(([x,y],i)=><motion.circle key={i} cx={x} cy={y} r="3" fill="#67e8f9" animate={{opacity:[.3,1,.3],scale:[.8,1.3,.8]}} style={{transformOrigin:`${x}px ${y}px`}} transition={{...F,duration:1.6,delay:i*.25}}/>)}</svg>;
}
function CommunityScene() {
  const angles=[0,72,144,216,288];
  return <svg viewBox="0 0 220 130" className="h-auto w-full"><motion.circle cx="110" cy="65" r="18" fill="none" stroke="#a78bfa" strokeWidth="2" animate={{r:[18,34,18],opacity:[.8,0,.8]}} transition={{...F,duration:2.5}}/>{angles.map((deg,i)=>{const a=deg*Math.PI/180,x=110+54*Math.cos(a),y=65+40*Math.sin(a);return <g key={i}><motion.line x1="110" y1="65" x2={x} y2={y} stroke="#a78bfa" strokeWidth="1.5" animate={{strokeOpacity:[.15,.7,.15]}} transition={{...F,duration:2,delay:i*.3}}/><motion.circle cx={x} cy={y} r="7" fill="#a78bfa" animate={{scale:[1,1.25,1]}} style={{transformOrigin:`${x}px ${y}px`}} transition={{...F,duration:2,delay:i*.3}}/></g>})}<motion.circle cx="110" cy="65" r="11" fill="#c4b5fd" animate={{scale:[1,1.15,1]}} style={{transformOrigin:'110px 65px'}} transition={{...F,duration:2}}/></svg>;
}
function MilestoneScene() {
  return <svg viewBox="0 0 220 130" className="h-auto w-full"><motion.circle cx="110" cy="65" r="46" fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="8 10" animate={{rotate:360}} transition={{duration:14,repeat:Infinity,ease:'linear'}} style={{transformOrigin:'110px 65px'}}/><motion.path d="M110 45 l5.5 11 12 1.8 -8.7 8.5 2 12 -10.8 -5.7 -10.8 5.7 2 -12 -8.7 -8.5 12 -1.8 z" fill="#fbbf24" animate={{scale:[1,1.2,1],rotate:[0,10,0]}} style={{transformOrigin:'110px 65px'}} transition={{...F,duration:2.4}}/>{[0,1,2,3].map(i=><motion.circle key={i} cx={110+46*Math.cos(i*Math.PI/2)} cy={65+46*Math.sin(i*Math.PI/2)} r="3" fill="#fde68a" animate={{opacity:[.2,1,.2],scale:[.8,1.4,.8]}} style={{transformOrigin:'110px 65px'}} transition={{...F,duration:1.8,delay:i*.45}}/>)}</svg>;
}
const SCENES={Founding:FoundingScene,Growth:GrowthScene,Technology:TechnologyScene,Community:CommunityScene,Milestone:MilestoneScene};
export default function CampusScene({theme='Growth'}:{theme?:keyof typeof SCENES}) {
  const Scene=SCENES[theme]||GrowthScene;
  return <Scene/>;
}
