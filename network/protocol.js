// Shared connection-layer contract; game rules remain in the existing core.
(function(root,factory){
 const p=factory();
 if(typeof module==="object"&&module.exports)module.exports=p;
 else root.SHNetProtocol=p;
})(globalThis,()=>Object.freeze({
 protocol:"SHC-NET/2",release:"V2.7.0-MAP",gameSchema:"V2.7.0-MAP",
 route:"/ws",defaultPort:8080,defaultPlayers:5,currentGameMaxPlayers:5,
 modes:Object.freeze({single:"local",sync:"server",async:"reserved"}),
 limits:Object.freeze({bytes:16384,authMs:15000,heartbeatMs:20000,messagesPerSecond:20}),
 stage:"M03-02",mapSchema:"asia-1",
 features:Object.freeze({connect:true,admission:true,accounts:true,lobby:true,gameAuthority:false,worldSync:false,commands:false,async:false})
}));
