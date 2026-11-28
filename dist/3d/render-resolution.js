const deviceLimits = {low:.8,medium:1.2,high:1.85};
export const isDetailedQuality = quality => quality==='high'||quality==='ultra';

// Ultra explicitly asks for a UHD framebuffer rather than multiplying DPR.
// Fit other aspect ratios inside UHD and obey the GPU's texture-size limit.
export function renderResolution(width,height,quality='high',dpr=1,scale=1,maxTexture=8192) {
  const [wLimit,hLimit] = quality==='ultra'?[3840,2160]:quality==='high'?[2560,1440]:[1920,1080];
  const deviceRatio=quality==='ultra'?Infinity:Math.min(dpr,deviceLimits[quality]??deviceLimits.high);
  const ratio=Math.min(deviceRatio,Math.min(maxTexture,wLimit)/width,Math.min(maxTexture,hLimit)/height)*scale;
  return {ratio,width:Math.max(1,Math.floor(width*ratio+1e-7)),height:Math.max(1,Math.floor(height*ratio+1e-7))};
}
