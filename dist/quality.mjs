// Size the backing canvas independently of scene detail. Slow frames must
// persist before scaling down; a quiet scene can recover detail afterward.
export function renderResolution({dpr=1,software=false,compact=false}={}){
  const max=Math.max(1,Math.min(dpr,software?(compact?1.55:1.35):compact?2:1.75));
  let scale=max, slow=0, fast=0;
  return {
    get scale(){return scale;},
    sample(ms,moving){
      if(!Number.isFinite(ms))return false;
      if(ms>33){slow++;fast=0;}
      else if(ms<16){fast++;slow=Math.max(0,slow-2);}
      else{slow=Math.max(0,slow-1);fast=0;}
      if(slow>=10&&scale>1){
        scale=Math.max(1,Number((scale-.15).toFixed(2)));slow=0;return true;
      }
      if(!moving&&fast>=18&&scale<max){
        scale=Math.min(max,Number((scale+.15).toFixed(2)));fast=0;return true;
      }
      return false;
    }
  };
}
