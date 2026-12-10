// Fixed world coordinates keep surface features in place when tree LODs change.
export function addWoodlandDetail(material, kind, texture, skyReturn = 1) {
  const fill = skyReturn.toFixed(2);
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => previousKey + '|woodland:' + kind + ':' + skyReturn;
  material.onBeforeCompile = shader => {
    previous.call(material, shader);
    shader.uniforms.woodlandTile = {value: texture};
    shader.vertexShader = 'varying vec3 woodlandPoint;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 woodlandLocal = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        woodlandLocal = instanceMatrix * woodlandLocal;
      #endif
      woodlandPoint = (modelMatrix * woodlandLocal).xyz;`);
    shader.fragmentShader = 'uniform sampler2D woodlandTile; varying vec3 woodlandPoint;\n' + shader.fragmentShader;
    const coordinates = kind === 'bark' ? 'vec2(p.x + .72*p.z, .19*p.y)'
      : 'p.xz + vec2(.43, .28)*p.y';
    if(kind==='crown'){
      shader.vertexShader='attribute float innerLeaves; varying float leafDepth;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nleafDepth=innerLeaves;');
      shader.fragmentShader='varying float leafDepth;\n'+shader.fragmentShader;
    }
    const gaps = kind === 'crown' ? `
      // Opaque leaf groups with openings in the gaps. Mipmaps close tiny
      // holes in distant trees, preventing a sparkling silhouette in motion.
      float sprig = texture2D(woodlandTile, vec2(p.x-.63*p.z,p.y+.31*p.z)*1.46).r;
      float leafFleck = texture2D(woodlandTile, vec2(p.x+.37*p.z,p.y-.21*p.z)*2.65).b;
      float patchTone=texture2D(woodlandTile,p.xz*.161+vec2(.09,-.13)*p.y).r;
      float cluster = .35*grain+.29*sprig+.20*patchTone+.16*leafFleck;
      float nearLeaf=1.-smoothstep(8.,26.,length(cameraPosition-p));
      float opening=mix(.405,.491,nearLeaf)-.069*leafDepth;
      if (cluster < opening) discard;
      diffuseColor.rgb *= (.64+.56*smoothstep(.35,.76,cluster))
        * (.86+.27*smoothstep(.29,.72,leafFleck));` : '';
    const floorDetail = `
      vec2 floorUV = woodlandPoint.xz;
      vec2 terrainPatch = texture2D(woodlandTile, floorUV * .016 + vec2(.37,.13)).rg;
      vec2 bent = floorUV + (terrainPatch - .5) * 2.8;
      vec3 a = texture2D(woodlandTile, mat2(.87,.49,-.49,.87) * bent * .42).rgb;
      vec3 b = texture2D(woodlandTile, mat2(.45,-.89,.89,.45) * floorUV * .68 + vec2(.21,.57)).rgb;
      float fine = texture2D(woodlandTile, mat2(.71,-.70,.70,.71) * floorUV * 1.8).b;
      float moss = smoothstep(.29,.72,terrainPatch.r*.72 + a.r*.28);
      float litter = max(a.b * (1.-.72*moss), b.b*(.25+.60*moss));
      float humus = a.r*.40 + b.g*.35 + terrainPatch.g*.25;
      float grain = .20 + humus*.48 + moss*.19 + litter*.24;
      vec3 bed = mix(vec3(1.02,.84,.73),vec3(.86,1.08,.82),moss);
      bed = mix(bed,vec3(1.22,1.01,.76),litter*.62);
      diffuseColor.rgb *= bed * (.72 + humus*.52 + litter*.36)
        * (.88+.24*smoothstep(.22,.78,fine));`;
    const detailChannel=kind==='bark'?'g':'r';
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 p = woodlandPoint;
      ${kind === 'soil' ? floorDetail : `float grain = texture2D(woodlandTile, (${coordinates}) * .45).${detailChannel};`}
      ${kind==='bark'?'diffuseColor.rgb *= .70 + .43*smoothstep(.22,.80,grain);':''}
      ${kind==='stone'?`float mineral = texture2D(woodlandTile, (p.xz + vec2(.31,.47)*p.y)*1.55).b;
      float fissure = texture2D(woodlandTile, (p.xz + vec2(.57,.16)*p.y)*.86).g;
      diffuseColor.rgb *= .66+.31*smoothstep(.23,.76,grain)+.20*smoothstep(.35,.75,mineral);
      diffuseColor.rgb *= 1.-.19*(1.-smoothstep(.24,.43,fissure));`:''}
      ${gaps}`);

    if (kind === 'crown') {
      if (skyReturn > 1) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float skyFacing = dot(normal, normalize(mat3(viewMatrix)*vec3(-.44,.78,.45)));
        // Wrap the sky contribution around the rim, keeping the underside dark.
        float canopySky = smoothstep(-.38, .94, skyFacing);
        float canopyPatch = patchTone;
        outgoingLight += vec3(.015,.021,.020) * ${(skyReturn - 1).toFixed(2)} *
          (.06 + .84*canopySky) * (.06 + .54*cluster*cluster + .19*canopyPatch);
        outgoingLight *= (1.-.54*leafDepth)*(.71+.42*smoothstep(.22,.74,patchTone));
        #include <opaque_fragment>`);
      return;
    }
    // A weak cool sky return on exposed faces. Ground vertex colours include
    // the existing contact shade beneath trunks and stones.
    const tint = kind === 'soil' ? 'vec3(.009, .011, .012) * vColor.rgb'
      : kind === 'bark' ? 'vec3(.010, .013, .015)' : 'vec3(.015, .018, .020)';
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float skyFacing = dot(normal, normalize(mat3(viewMatrix)*vec3(-.44,.78,.45)));
      outgoingLight += ${tint} * ${fill} * (.08 + .92*max(0.,skyFacing)) * grain * grain;
      ${kind==='soil'?`// A trace of near-field sky return reveals the ground without lifting distant shade.
      float nearGround = 1. - smoothstep(1.0, 5.0, length(cameraPosition-p));
      outgoingLight += vec3(.005, .006, .0065) * nearGround
        * (.18 + .82*smoothstep(.35, .78, grain)) * vColor.rgb;`:''}
      #include <opaque_fragment>`);
  };
}
