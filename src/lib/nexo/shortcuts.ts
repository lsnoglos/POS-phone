export function shortcut(event: Pick<KeyboardEvent,"key"|"ctrlKey"|"altKey"|"shiftKey"|"metaKey"|"repeat"|"isComposing">) {
  if(event.ctrlKey || event.altKey || event.shiftKey || event.metaKey || event.repeat || event.isComposing) return null;
  switch(event.key) {
    case "F2": return "search";
    case "F4": return "scan";
    case "F8": return "review";
    default: return null;
  }
}

export function reminderNumber(phone:string) {
  const raw=phone.replace(/[ ()-]/g,"");
  if(/^[25678]\d{7}$/.test(raw)) return "505"+raw;
  if(/^505[25678]\d{7}$/.test(raw)) return raw;
  if(/^\+[1-9]\d{7,14}$/.test(raw)) return raw.slice(1);
  return null;
}
