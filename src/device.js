// Touch-first screens. iPads report themselves as Macs, so touch points are checked too.
export const isTouch = () => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && /Mac|iPad|iPhone/.test(navigator.platform));
