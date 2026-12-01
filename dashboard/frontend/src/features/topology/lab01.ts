import type {TopologyDefinition} from './model';
export const lab01:TopologyDefinition={
 id:'lab01',title:'Lab 01 — Logical architecture',description:'Illustrative allowed request, not a live trace. Registry and OPA are control-plane dependencies; the protected operation is implemented inside the gateway.',
 containers:[{id:'lab',x:230,y:10,width:560,height:440,title:'Lab services'},{id:'control',parentId:'lab',x:470,y:60,width:300,height:360,title:'Control plane'}],
 nodes:[
 {id:'agent',x:20,y:150,width:170,height:65,title:'Agent client',subtitle:'Synthetic workload',description:'Requests a client credential token and invokes the gateway.'},
 {id:'gateway',containerId:'lab',x:250,y:150,width:190,height:65,title:'Tool gateway',subtitle:'Policy enforcement',description:'Validates token, checks lifecycle and policy, then performs the synthetic operation.'},
 {id:'idp',containerId:'control',x:500,y:100,width:230,height:65,title:'Keycloak',subtitle:'Identity provider',description:'Issues access tokens; gateway validates JWT identity.'},
 {id:'registry',containerId:'control',x:500,y:220,width:230,height:65,title:'Agent registry',subtitle:'Lifecycle state',description:'Returns registration and active state.'},
 {id:'opa',containerId:'control',x:500,y:335,width:230,height:65,title:'OPA',subtitle:'Policy decision',description:'Evaluates identity, lifecycle and action.'},
 {id:'record',containerId:'lab',x:250,y:335,width:190,height:65,title:'Record operation',subtitle:'Inside gateway',description:'Synthetic protected operation, not a separate deployed service.'}
 ],
 edges:[
 {id:'token',source:'agent',target:'idp',points:[[105,150],[105,45],[615,45],[615,100]]},
 {id:'token-return',source:'idp',target:'agent',type:'return',points:[[500,120],[210,120],[210,165],[190,165]]},
 {id:'request',source:'agent',target:'gateway',points:[[190,190],[250,190]]},
 {id:'registry-check',source:'gateway',target:'registry',points:[[440,180],[455,180],[455,240],[500,240]]},
 {id:'registry-return',source:'registry',target:'gateway',type:'return',points:[[500,265],[465,265],[465,205],[440,205]]},
 {id:'policy',source:'gateway',target:'opa',points:[[400,215],[400,300],[615,300],[615,335]]},
 {id:'policy-return',source:'opa',target:'gateway',type:'return',points:[[500,365],[450,365],[450,225],[425,225],[425,215]]},
 {id:'allow',source:'gateway',target:'record',points:[[300,215],[300,335]]}
 ],
 flows:[{id:'allowed',title:'Allowed read',steps:[
 {nodeId:'agent',edgeIds:[],title:'Start with agent client'},
 {nodeId:'idp',edgeIds:['token'],title:'Authenticate client',description:'Request a client credentials token.'},
 {nodeId:'agent',edgeIds:['token-return'],title:'Receive token'},
 {nodeId:'gateway',edgeIds:['request'],title:'Request read',description:'Gateway validates JWT signature, issuer, audience and expiry.'},
 {nodeId:'registry',edgeIds:['registry-check'],title:'Check lifecycle'},
 {nodeId:'gateway',edgeIds:['registry-return'],title:'Receive active state'},
 {nodeId:'opa',edgeIds:['policy'],title:'Evaluate policy'},
 {nodeId:'gateway',edgeIds:['policy-return'],title:'Enforce allow decision'},
 {nodeId:'record',edgeIds:['allow'],title:'Perform synthetic read',description:'Expected HTTP 200. This is not observed evidence.'}
 ]}]
};
