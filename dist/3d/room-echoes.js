// Optional traces, never quest evidence. English keys are the permanent room titles.
const traces = {
  'Night canteen':['Two portions. One is wrapped in a towel to keep it warm.','两份夜宵。有一份裹在毛巾里，怕凉。'],
  'Valve bench':['A small hand drew arrows on the valve. Gary added: “Other way, Eli.”','有人用小小的手画了箭头。Gary 在旁边写：Eli，反啦。'],
  'Steam recorder':['The pressure fell at six. Somebody stayed to turn the wheel.','六点整，压力降了下去。有人留下来把阀门拧到底了。'],
  'Stores 00':['The minute hand goes back. The soup in the other room stays cold.','分针在倒走。隔壁的汤却没再热起来。'],
  'Typing pool':['The last key sticks. Every line ends in the same letter: G.','最后一颗键卡住了。每行末尾都多出一个 G。'],
  'Staff portraits':['The timer caught an empty stool and a hand holding the door.','定时快门拍到一把空凳子，还有一只扶着门的手。'],
  'Mail intake':['A packet of seeds. Address: the last stop, up.','一小包种子。地址写着：往上，坐到最后一站。'],
  'Interview booth':['Before the questions start, someone asks if his son got home.','提问还没开始，就有人问他儿子到家没有。'],
  'Tea kitchen':['Someone scrubbed the name off the cup. The initials are underneath.','杯子上的名字洗掉了。底下还刻着两个字母。'],
  'Linen exchange':['One sheet short. The ledger says it went upstairs as a sling.','少了一条床单。登记本上写着：撕作吊带，送往楼上。'],
  'Lost property':['A little mitten. Its mate was sewn to a coat sleeve.','一只小手套。另一只缝在外套袖口上。'],
  'Timekeeper':['The clock is two minutes fast. There is a note: “Please leave it.”','钟快了两分钟。旁边贴着：请别调准。'],
  'First aid':['The last pair of scissors left here tied to a wrist.','最后一把剪刀是用绳子系在手腕上带走的。'],
  'Repairs':['The work order is for a door that closes too soon.','维修单上写着：这道门关得太快了。'],
  'Dispatch':['Someone typed the address twice, once for each sister.','同一个地址打了两遍。姐妹俩一人一份。'],
  'Switchboard':['The fourth-floor jack is still warm. The other end goes down, not out.','四楼的插孔还有余温。另一头接往楼下，不是外线。'],
  'Carbon copies':['Under the blank line, the carbon paper still says GARY.','空白那一行下面，复写纸上还压着 GARY 四个字母。'],
  'Recovery':['The pillow sinks. A child has left a paper star in the crease.','枕头陷了下去。褶子里藏着一颗孩子折的纸星星。'],
  'Line test':['Both lamps lit together. She was calling me, too.','两盏灯一起亮了。原来，她那时也在打给我。'],
  'Film intake':['The envelope says “Do not cut the last frame.”','底片袋上写着：最后一格不要剪。'],
  'Plate repair':['The scratches stop just short of his fingers.','划痕刚好停在他的指尖前。'],
  'Intake ledger':['The paper has a line for leaving. None for going back.','纸上有一栏写离开。没有一栏能填折返。'],
  'Exchange':['A strand of red wool connects two extensions.','一小截红毛线，把两部分机系在了一起。'],
  'Specimens':['The jar holds a button melted flat on one side.','瓶里装着一颗扣子，一面被烤平了。'],
  'Screening':['Run it slowly and you can see him turn around.','放慢一点，就看得见他回头。'],
  'Recall desk':['Thirty requests. All in the same handwriting.','三十张调阅单，笔迹一模一样。'],
  'Timers':['A bell was due at six. The hammer is wrapped in cloth.','六点本该响铃。铃锤被布条缠住了。'],
  'Cassette store':['Side A: evacuation. Side B: someone counting the children.','A 面：疏散。B 面：有人在数孩子。'],
  'Listening room':['Behind the busy signal, a pencil taps twice.','忙音底下，有铅笔轻敲了两下。'],
  'Watch repair':['The spring is fine. Someone took the hands off.','发条没坏。有人把指针摘了。'],
  'Night ration':['A pencilled order: “No onions in his, please.”','铅笔写的订餐单：他的那一份，请别放洋葱。'],
  'Aid log':['The last entry is a drawing of the way to the stairs.','最后一条记录是张手绘的楼梯路线图。'],
  'Packing':['A child put pinholes in the lid so the seeds could breathe.','有个孩子在盒盖上扎了小孔，说这样种子能呼吸。'],
  'Returns':['The stamp reads RETURNED, not DELIVERED.','印章上刻着「退回」，不是「送达」。'],
  'Relief desk':['The next shift signed in. No one signed Gary out by hand.','接班人签了到。没人亲手替 Gary 签退。'],
  'Exposure':['One frame after the corridor emptied: a sleeve still caught in the light.','走廊空了以后的那一格，光里还有半截衣袖。'],
  'Test line':['The lower lamp answers first this time. Upstairs, a chair slides back.','这一次，楼下的灯先亮了。楼上有人拉开椅子。'],
  'Splice bench':['Two seconds of clear leader where the order was read.','念到那条命令的地方，接了两秒透明片。'],
  'Bell tower':['The clock runs back to 17:59. The bell strikes once too late.','钟倒回了 17:59。迟到的铃声只响了一下。'],
  'Reserve tape':['A second voice counts the children again, more slowly.','另一个声音把孩子重新数了一遍。这次很慢。'],
  'Washroom':['The lid lifts by itself. A spoon small enough for Eli is tucked inside.','盒盖自己掀开了。里面藏着一把刚好够 Eli 用的小勺。'],
  'Triage':['The bed rises as if someone just stood up. The shoes are still here.','床垫弹了回来，像是有人刚刚起身。鞋还在。'],
  'Unclaimed':['One envelope slips out. Instead of a name: “For whoever held the door.”','掉出一封信。收件人那栏写着：给替我撑住门的人。']
};

const SIDE_BENCH = 1.96;
// Local +Z faces back towards the entrance. Leave the middle of the rear wall
// free where there is a second door. Both the furniture and its collider use this datum.
export function fitRoom(room,door,size){
  const {dx,dz}=door, depth=(room.depth+1)*size, offset=room.child?SIDE_BENCH:0;
  const x=door.x-dx*depth+dz*offset, z=door.z-dz*depth-dx*offset;
  const station={x:x+dx*.62,z:z+dz*.62,dx,dz,room:room.id,prop:room.prop,title:room.title,
    pair:traces[room.title[0]],reach:1.85};
  return {x,z,dx,dz,station};
}

// The child doorway takes the middle bay and fitRoom offsets the bench to
// local right. Reserve the left rear bay for the bureau, independent of yaw
// or floating-point ties between equidistant corners.
export function cabinetWall(room,size){
  const {x,z,dx,dz}=room.fit;
  const lateral=size+SIDE_BENCH;
  return {x:x-dz*lateral+dx*.25,z:z+dx*lateral+dz*.25,dx:-dx,dz:-dz};
}

export function roomObstacle(room,x,z,r){
  const {dx,dz}=room.fit;
  const a=x-room.fit.x,b=z-room.fit.z;
  return Math.abs(a*dz-b*dx)<1.12+r && a*dx+b*dz<.86+r;
}

export function playTrace(state,station,inspect){
  const room=state.roomIndex.get(station.room);
  if(inspect){
    state.emit('story',{pair:station.pair,id:'trace',room:room.id});
    state.emit('sound',{name:'interact',position:station});
  }
  if(state.time-(room.played??-Infinity)<.85)return;
  room.played=state.time;
  state.emit('sound',{name:'room-trace',position:station});
}

export function crossThreshold(state){
  const tile=state.map.at(state.x,state.z),id=tile?.room;
  if(state.insideRoom!==id){
    state.insideRoom=id;
    state.thresholdAt=state.time;
    const room=state.roomIndex.get(id);
    if(!room)return;
    room.entered=state.time;
    // Only arm the catch on a real entry, not on load, respawn or a return
    // from a nested room. A deliberate close always wins.
    room.armed=tile.v===0 && !!room.child;
    if(room.secret && room.played==null) playTrace(state,room.fit.station,false);
  }
  if(!id || tile.v!==1)return;
  const room=state.roomIndex.get(id);
  if(!room.armed)return;
  room.armed=false;
  const door=state.sceneDoors.find(d=>d.id===room.child);
  if(!door?.secret || door.touched || door.open || door.progress>0)return;
  door.open=door.touched=true;
  state.emit('sound',{name:'hatch',position:door});
}

const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
export function tracePose(t,reduced){
  const awake=t>=0 && t<4;
  if(reduced)return {turn:0,lift:+awake,first:+awake,second:+awake,pulse:0};
  const lift=smooth((t-.16)/.72)-smooth((t-2.9)/.86);
  return {lift,turn:smooth(t/3.6),first:smooth(t/.14)-smooth((t-2.76)/.27),
    second:smooth((t-.64)/.14)-smooth((t-3.16)/.27),
    pulse:awake?Math.sin(t*18)*Math.exp(-1.9*t):0};
}
