// Authored door anchors, retained from the visible scene rather than generated
// from a wall-decoration hash. Each anchor now owns actual floor behind its wall.
// No renderer or level import: decoding and collision consume the same topology.
const OFFICE = [
  [16,1,1,0],[16,3,1,0],[4,4,0,1],[12,4,0,-1],[5,5,0,1],
  [15,6,1,0],[15,7,1,0],[5,9,0,1],[15,10,1,0],[15,11,1,0],
  [15,12,1,0],[19,13,-1,0],[19,14,-1,0],[19,15,-1,0],[11,17,0,-1],
];
const CRIMSON = [
  [4,0,0,1],[5,0,0,1],[11,2,0,-1],[15,2,1,0],[11,4,0,-1],[15,4,1,0],
  [5,5,0,1],[15,5,1,0],[12,6,0,-1],[15,6,1,0],[5,7,0,1],[12,9,0,-1],
  [11,11,0,-1],[12,11,0,-1],[16,11,1,0],[4,12,0,1],[5,12,0,1],
  [12,13,0,-1],[16,13,1,0],[4,14,0,1],[5,14,0,1],[16,14,1,0],
  [11,15,0,-1],[12,15,0,-1],
];
export const WALL_PORTALS = Object.freeze({ office: OFFICE, 'crimson-archive': CRIMSON });
// The old anchors above are persistent save IDs, NOT cut locations. A plan
// starts on an outside wall. A number instead of a coordinate means an inner
// door in the rear wall of that suite. No original corridor is excavated.
const plans = {
  boiler: [
    [[1,16,1,0], 'Night canteen','夜班餐间','meal'],
    [[1,8,1,0], 'Valve bench','阀门工坊','bench'],
    [[24,8,-1,0], 'Steam recorder','蒸汽记录室','reel'],
    [0, 'Stores 00','零号库','clock','minute'],
  ],
  office: [
    [[8,0,0,1],'Typing pool','打字室','desk'],
    [[12,0,0,1],'Staff portraits','职员照相室','reel'],
    [[18,0,0,1],'Mail intake','收发室','post'],
    [[0,3,1,0],'Interview booth','访谈间','reel'],
    [[0,7,1,0],'Tea kitchen','茶水间','meal'],
    [[0,11,1,0],'Linen exchange','被服间','ward'],
    [[3,15,0,-1],'Lost property','失物招领','post'],
    [[23,2,-1,0],'Timekeeper','考勤室','clock'],
    [[23,6,-1,0],'First aid','医务室','ward'],
    [[23,10,-1,0],'Repairs','维修间','bench'],
    [[19,15,-1,0],'Dispatch','发件室','desk'],
    [[11,17,0,-1],'Switchboard','总机室','phone'],
    [0,'Carbon copies','复写间','post','names'],
    [5,'Recovery','休息室','ward','bed'],
    [11,'Line test','线路测试间','phone','line'],
  ],
  'crimson-archive': [
    [[2,0,0,1],'Film intake','底片接收','reel'],
    [[6,0,0,1],'Plate repair','修版间','bench'],
    [[10,0,0,1],'Intake ledger','入库登记','desk'],
    [[15,0,0,1],'Exchange','接线间','phone'],
    [[18,2,-1,0],'Specimens','样本室','ward'],
    [[18,6,-1,0],'Screening','放映间','reel'],
    [[18,10,-1,0],'Recall desk','调阅室','desk'],
    [[18,14,-1,0],'Timers','定时室','clock'],
    [[0,1,1,0],'Cassette store','磁带库','post'],
    [[0,5,1,0],'Listening room','听音间','phone'],
    [[0,11,1,0],'Watch repair','修表间','bench'],
    [[0,15,1,0],'Night ration','夜餐室','meal'],
    [[1,16,0,-1],'Aid log','急救登记','ward'],
    [[5,16,0,-1],'Packing','封装间','bench'],
    [[9,16,0,-1],'Returns','退件室','post'],
    [[16,16,0,-1],'Relief desk','接班室','desk'],
    [0,'Exposure','曝光间','reel','film'], [3,'Test line','试音间','phone','line'],
    [5,'Splice bench','接片室','bench'], [7,'Bell tower','钟鸣室','clock','minute'],
    [9,'Reserve tape','备份间','reel'], [11,'Washroom','餐具清洗','meal','lunch'],
    [12,'Triage','分诊间','ward','bed'], [14,'Unclaimed','无人认领','post','names'],
  ]
};
const key = (col, row) => `${col}/${row}`;
const isFloor = kind => kind != null && kind !== ' ' && kind !== '#';

export function doorTopology(level, tileSize) {
  const cells = new Map();
  for (const [row, line] of level.rows.entries()) for (const [col, kind] of [...line].entries()) {
    if (kind !== ' ') cells.set(key(col, row), { col, row, kind });
  }
  const get = (col,row) => cells.get(key(col,row));
  const doors = [], rooms = [], added = new Map();
  const pads = level.shortcut?.pads ?? [];
  const protectedGaps = new Set(pads.slice(1).map(([x,z],i) => key((pads[i][0]+x)/2,(pads[i][1]+z)/2)));
  for (const [i,[entry,en,zh,prop,secret]] of (plans[level.id] ?? []).entries()) {
    const parent = typeof entry === 'number' ? rooms[entry] : null;
    const [col,row,dx,dz] = parent ? parent.rear : entry;
    const anchor = WALL_PORTALS[level.id]?.[i];
    const id = anchor ? `wall-${anchor.join('-')}` : `store-${i}`;
    const entrance = [col+dx,row+dz];
    if (!isFloor(get(...entrance)?.kind)) throw Error(`No approach for ${level.id}/${id}`);
    const title = [en,zh];
    // Local +v is into the room. Recess the entrance by one bay, then
    // open out into a staggered workshop, a square ward or an L-shaped bay.
    const position = (u,v) => [col-dx*v+dz*u,row-dz*v-dx*u];
    const depth = secret || prop==='ward' || prop==='reel' ? 3 : 2;
    const room = {id,title,prop,secret,kind:'room',cells:[],entrance,depth,
      rear:[...position(0,depth+1),dx,dz],parent:parent?.id};
    if (parent) parent.child = id;
    for(let v=0;v<=depth;v++) for(let u=-1;u<=1;u++) {
      if (!v && u) continue;
      if (v===1 && (prop==='post' && u===1 || prop==='reel' && u===-1)) continue;
      const [c,r]=position(u,v), k=key(c,r);
      if(isFloor(get(c,r)?.kind)||protectedGaps.has(k)) throw Error(`Room overlap: ${level.id}/${id} at ${k}`);
      const tile={col:c,row:r,kind:'.',room:id,doorRoute:true,u,v};
      cells.set(k,tile);added.set(k,tile);room.cells.push([c,r]);
    }
    rooms.push(room);
    doors.push({id,col,row,dx,dz,x:(col+.5+dx*.5)*tileSize,z:(row+.5+dz*.5)*tileSize,
      axis:dx?'ew':'ns',finish:'wood',initial:false,span:.72,aperture:true,
      wallSpan:tileSize/2,reach:1.75,swingSign:-(dx||dz),title,room:id,secret});
  }
  // Add real enclosure around new floor, without filling the original shortcut
  // voids or changing any phase-owned tile, station, evidence or apparition.
  for (const tile of added.values()) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const col = tile.col + dx, row = tile.row + dz, k = key(col, row);
    if (!cells.has(k) && !protectedGaps.has(k)) cells.set(k, { col, row, kind: '#', annexShell: true });
  }
  const all = [...cells.values()];
  const bounds = {
    minCol: Math.min(0, ...all.map(t => t.col)), minRow: Math.min(0, ...all.map(t => t.row)),
    maxCol: Math.max(level.rows[0].length - 1, ...all.map(t => t.col)),
    maxRow: Math.max(level.rows.length - 1, ...all.map(t => t.row)),
  };
  return { cells: all, doors, rooms, bounds };
}
