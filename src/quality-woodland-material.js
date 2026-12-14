// Adapted from the current Travinki source, 2026-12-12. See docs/realism-mode.md.
// The root translation survives rebatching, LOD changes and cubemap passes.
// Use the same local growth field for the trunk, its forks and the leaves.
// The first two metres of the stem stay inside the original walk proxy.
export function addTreeShape(vertexShader){
  return vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec2 rootXZ = instanceMatrix[3].xz;
      vec4 growth = fract(rootXZ.x * vec4(.75487767,.56984029,.438289,.31830989)
                        + rootXZ.y * vec4(.41421356,.61803399,.82842712,.73205081)
                        + vec4(.32,.61,.17,.48)) * 2. - 1.;
      float stem = max(0., position.y - 2.);
      float radius2 = dot(position.xz,position.xz);
      float fork = smoothstep(.51, 1.85, radius2) * smoothstep(.94, 1.64, position.y);
      // Different sides of the same whorl grow to different lengths.
      vec2 axis = position.xz * inversesqrt(.22 + radius2);
      float side = dot(axis,growth.zw);
      float tier = sin(position.y * (1.63 + .32*growth.w) + 3.14*growth.z + side);
      float reach = clamp(.095*growth.z + .12*side + .105*tier, -.26, .18);
      float turn = smoothstep(1.,4.,position.y) * (.11*growth.w + .037*growth.x*stem) + fork*.084*tier;
      vec2 spin = vec2(cos(turn),sin(turn));
      transformed.xz *= 1. + fork * reach;
      transformed.xz = mat2(spin.x,spin.y,-spin.y,spin.x) * transformed.xz;
      transformed.y += fork * (.30*side + .17*tier) + stem*.032*growth.w;
      // A slow bend through the crown follows the lean of the trunk.
      transformed.xz += stem * (.064*growth.xy + .024*growth.zw*sin(stem*.73));
    #endif`);
}

// Fixed world coordinates keep surface features in place when tree LODs change.
export function addWoodlandDetail(material, kind, texture, skyReturn = 1, treeSpill = null, projectorDetail = null) {
  const litTree = treeSpill && (kind === 'bark' || kind === 'crown');
  const fill = skyReturn.toFixed(2);
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => previousKey + '|woodland:' + kind + ':' + skyReturn + (litTree ? '|spill' : '');
  material.onBeforeCompile = shader => {
    previous.call(material, shader);
    if(kind==='bark'||kind==='crown')shader.vertexShader=addTreeShape(shader.vertexShader);
    shader.uniforms.woodlandTile = {value: texture};
    if(projectorDetail){
      shader.uniforms.projectorDetail=projectorDetail;
      shader.fragmentShader='uniform float projectorDetail;\n'+shader.fragmentShader;
      // World-anchored microrelief, reconstructed in view space from derivatives.
      // Uniform zero leaves the ordinary mode's normals untouched.
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(projectorDetail>.001){
          vec2 reliefUV=${kind==='bark'?'vec2(woodlandPoint.x+.72*woodlandPoint.z,woodlandPoint.y*.19)':'woodlandPoint.xz+woodlandPoint.y*vec2(.43,.28)'};
          float relief=texture2D(woodlandTile,reliefUV*${kind==='soil'?'1.8':'2.4'}).${kind==='bark'?'g':'b'};
          vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
          vec3 rx=cross(sy,normal),ry=cross(normal,sx);
          float determinant=dot(sx,rx);
          vec3 gradient=sign(determinant)*(dFdx(relief)*rx+dFdy(relief)*ry);
          normal=normalize(max(abs(determinant),1e-8)*normal-gradient*${kind==='crown'?'.045':kind==='soil'?'.006':'.14'}*projectorDetail);
        }
      `);
    }

    // The exported base UVs choose a projection per triangle. A coarser LOD
    // can choose another face axis at the same place on the trunk or rock.
    const baseUv = kind === 'bark' ? 'vec2(woodlandPoint.x + .72*woodlandPoint.z, woodlandPoint.y*.25)*1.9'
      : kind === 'stone' ? '(woodlandPoint.xz + vec2(.43,.28)*woodlandPoint.y)*.65' : null;
    shader.vertexShader = 'varying vec3 woodlandPoint;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 woodlandLocal = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        woodlandLocal = instanceMatrix * woodlandLocal;
      #endif
      woodlandPoint = (modelMatrix * woodlandLocal).xyz;
      ${baseUv ? `#ifdef USE_MAP
        vMapUv = ${baseUv};
      #endif` : ''}`);
    shader.fragmentShader = 'uniform sampler2D woodlandTile; varying vec3 woodlandPoint;\n' + shader.fragmentShader;
    const coordinates = kind === 'bark' ? 'vec2(p.x + .72*p.z, .19*p.y)'
      : 'p.xz + vec2(.43, .28)*p.y';
    if(litTree){
      shader.uniforms.treeLightCentre=treeSpill.centre;
      shader.uniforms.treeLightColour=treeSpill.colour;
      shader.vertexShader='uniform vec3 treeLightCentre; varying float treeGlow;\n'+shader.vertexShader.replace(
        '#include <fog_vertex>', `#include <fog_vertex>
        vec3 spillOffset = woodlandPoint-treeLightCentre;
        treeGlow = 1. / (1. + dot(spillOffset,spillOffset)*.027);`);
      shader.fragmentShader='uniform vec3 treeLightColour; varying float treeGlow;\n'+shader.fragmentShader;
    }
    const reflectedLightTerm=litTree?'outgoingLight += treeLightColour * treeGlow * (.45 + .55*grain);':'';
    if(kind==='crown'){
      shader.vertexShader='attribute float projectorLeaf; varying float projectorLeafKind; attribute float innerLeaves; varying float leafDepth;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nleafDepth=innerLeaves;projectorLeafKind=projectorLeaf;');
      shader.fragmentShader='varying float leafDepth,projectorLeafKind;\n'+shader.fragmentShader;
    }
    const gaps = kind === 'crown' ? `
      // Opaque leaf groups with openings in the gaps. Mipmaps close tiny
      // holes in distant trees, preventing a sparkling silhouette in motion.
      float sprig = texture2D(woodlandTile, vec2(p.x-.63*p.z,p.y+.31*p.z)*1.46).r;
      float leafFleck = texture2D(woodlandTile, vec2(p.x+.37*p.z,p.y-.21*p.z)*2.65).b;
      float patchTone=texture2D(woodlandTile,p.xz*.161+vec2(.09,-.13)*p.y).r;
      float cluster = .35*grain+.29*sprig+.20*patchTone+.16*leafFleck;
      float nearLeaf=1.-smoothstep(8.,26.,length(cameraPosition-p));
      // Break up the close silhouette in groups instead of exposing an even shell.
      float opening=mix(.405,.537-.092*patchTone,nearLeaf)-.069*leafDepth;
      if (cluster < opening && projectorLeafKind < .5) discard;
      diffuseColor.rgb *= (.57+.70*smoothstep(.32,.75,cluster))
        * (.84+.31*smoothstep(.30,.73,leafFleck));` : '';
    if(kind==='soil'){
      shader.vertexShader='attribute float wear; varying float gravel;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n gravel=wear;');
      shader.fragmentShader='varying float gravel;\n'+shader.fragmentShader;
    }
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
      vec3 bed = mix(vec3(.94,.88,.79),vec3(.76,1.01,.78),moss);
      bed = mix(bed,vec3(1.22,1.01,.76),litter*.62);
      diffuseColor.rgb *= bed * (.67 + humus*.59 + litter*.42)
        * (.87+.22*smoothstep(.24,.76,fine));
      float brokenEdge=gravel+(fine-.5)*.48+(litter-.38)*.48+(a.g-.5)*.34;
      float gravelEdge=smoothstep(-.29,.24,brokenEdge);
      float verge=1.-smoothstep(.0,.54,abs(brokenEdge+.25));
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.34,1.08,.88),verge);
      float pebble=texture2D(woodlandTile,floorUV*.86).r;
      vec3 stone=vec3(.29,.215,.146)*(.18+.64*fine+.37*humus+.68*pebble);
      diffuseColor.rgb=mix(diffuseColor.rgb,stone,gravelEdge);`;
    const detailChannel=kind==='bark'?'g':'r';
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 p = woodlandPoint;
      ${kind === 'soil' ? floorDetail : `float grain = texture2D(woodlandTile, (${coordinates}) * .45).${detailChannel};`}
      ${kind==='bark'?'diffuseColor.rgb *= .70 + .43*smoothstep(.22,.80,grain);':''}
      ${kind==='stone'?`float mineral = texture2D(woodlandTile, (p.xz + vec2(.31,.47)*p.y)*1.55, .65).b;
      float fissure = texture2D(woodlandTile, (p.xz + vec2(.57,.16)*p.y)*.86).g;
      diffuseColor.rgb *= .66+.31*smoothstep(.23,.76,grain)+.20*smoothstep(.35,.75,mineral);
      diffuseColor.rgb *= 1.-.19*(1.-smoothstep(.24,.43,fissure));`:''}
      ${gaps}`);

    if (kind === 'crown') {
      if (skyReturn > 1) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        float skyFacing = dot(normal, normalize(mat3(viewMatrix)*vec3(-.44,.78,.45)));
        // Wrap the sky contribution around the rim, keeping the underside dark.
        float canopySky = smoothstep(-.22, .94, skyFacing);
        float canopyPatch = patchTone;
        outgoingLight += vec3(.015,.021,.020) * ${(skyReturn - 1).toFixed(2)} *
          (.045 + .88*canopySky) * (.04 + .60*cluster*cluster + .19*canopyPatch);
        outgoingLight *= (1.-.59*leafDepth)*(.68+.48*smoothstep(.22,.74,patchTone));
        ${reflectedLightTerm}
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
      ${reflectedLightTerm}
      ${kind==='soil'?`// A trace of near-field sky return reveals the ground without lifting distant shade.
      float nearGround = 1. - smoothstep(1.0, 6.2, length(cameraPosition-p));
      float floorRelief = smoothstep(.24, .56, .47*humus + .32*fine + .21*litter);
      outgoingLight += vec3(.005, .006, .0065) * nearGround
        * (.18 + .82*smoothstep(.35, .78, grain) + 1.15*floorRelief) * vColor.rgb;`:''}
      #include <opaque_fragment>`);
  };
}


// Low vegetation, stone and deadwood share the smoothed LED colour. Compute
// distance and face orientation per vertex, including instanced LOD meshes.
export function addObjectSpill(material, spill, strength) {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => previousKey + '|object-spill:' + strength;
  material.onBeforeCompile = function(shader, renderer) {
    previous.call(this, shader, renderer);
    shader.uniforms.objectLightCentre = spill.centre;
    shader.uniforms.objectLightColour = spill.colour;
    shader.vertexShader = 'uniform vec3 objectLightCentre; varying float objectBounce;\n' +
      shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec3 toLED = (viewMatrix * vec4(objectLightCentre, 1.)).xyz - mvPosition.xyz;
        float rangeSquared = dot(toLED, toLED);
        float facingLED = dot(normalize(transformedNormal), toLED * inversesqrt(max(.01, rangeSquared)));
        objectBounce = (.18 + .82 * max(0., facingLED)) / (1. + .095 * rangeSquared);`);
    shader.fragmentShader = 'uniform vec3 objectLightColour; varying float objectBounce;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        outgoingLight += objectLightColour * objectBounce * ${strength.toFixed(2)}
          * (.35 + .65 * clamp(diffuseColor.rgb, 0., 1.));
        #include <opaque_fragment>`);
  };
}
