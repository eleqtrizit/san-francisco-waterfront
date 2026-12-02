/** Run `fn` once the first frame has been presented (immediately if it already was). */
const flag='__waterfrontPresented';
export function afterFirstFrame(fn:()=>void){
  if((window as unknown as Record<string,unknown>)[flag])fn();
  else window.addEventListener('waterfront-presented',fn,{once:true});
}
export function markFirstFrame(){
  (window as unknown as Record<string,unknown>)[flag]=true;
  window.dispatchEvent(new Event('waterfront-presented'));
}
