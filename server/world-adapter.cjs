// The transport does not accept client-written world state.
// M03-02 onward installs the authoritative game adapter here.
function createWorldAdapter({worldDirectory}){
 return Object.freeze({
  worldDirectory,
  mode:"sync",
  ready:false,
  capabilities:Object.freeze({slots:false,worldSync:false,commands:false,save:false,async:false}),
  async dispatch(_identity,_command){
   return {ok:false,code:"GAME_NOT_READY"};
  },
  async close(){}
 });
}
module.exports={createWorldAdapter};
