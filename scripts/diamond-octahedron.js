// Erekir: Unknown Signal - Diamond planet: asteroid shaped like an octahedron.
// Same hex-cell look as vanilla asteroids (MeshBuilder.buildHex), but the
// silhouette is an octahedron, softened and roughened with noise.

var diamondId = "erekir-lost-sectors-diamond";

// ---- Tuning ----
var DIAMOND_DIVISIONS = 4;              // hex cell density (3 = chunky, 5 = fine)
var DIAMOND_AXES = [1.25, 0.8, 0.8];    // semi-axes X, Y, Z (multiplied by planet.radius)
var DIAMOND_ROUND = 0.18;               // 0 = sharp octahedron, 1 = sphere
var DIAMOND_NOISE = 0.10;               // surface roughness (fraction of radius)
var DIAMOND_SEED = 31;
var DIAMOND_COLOR_A = Color.valueOf("292936");
var DIAMOND_COLOR_B = Color.valueOf("A56B48");
var DIAMOND_COLOR_THRESHOLD = 0.5;

// Radius of the octahedron along a unit direction (1.0 = planet.radius).
function diamondShape(x, y, z){
    var s = Math.abs(x) / DIAMOND_AXES[0] + Math.abs(y) / DIAMOND_AXES[1] + Math.abs(z) / DIAMOND_AXES[2];
    var oct = 1 / s;
    return oct * (1 - DIAMOND_ROUND) + 0.7 * DIAMOND_ROUND;
}

function diamondCreateMesher(){
    return extend(HexMesher, {
        // buildHex is called with intensity 1, so the vertex radius is (1 + height) * planet.radius.
        getHeight: function(position){
            var n = Simplex.noise3d(7 + DIAMOND_SEED, 3, 0.55, 1.6, 5 + position.x, 5 + position.y, 5 + position.z);
            n = Math.max(-1, Math.min(1, (n - 0.5) * 2));
            var r = diamondShape(position.x, position.y, position.z) * (1 + n * DIAMOND_NOISE);
            return r - 1;
        },
        getColor: function(position, out){
            var c = Simplex.noise3d(8 + DIAMOND_SEED, 3, 0.6, 2.2, 5 + position.x, 5 + position.y, 5 + position.z);
            out.set(c > DIAMOND_COLOR_THRESHOLD ? DIAMOND_COLOR_B : DIAMOND_COLOR_A);
        }
    });
}

function diamondCreatePlanetMesh(planet){
    var mesh = MeshBuilder.buildHex(diamondCreateMesher(), DIAMOND_DIVISIONS, planet.radius, 1);

    return extend(PlanetMesh, planet, mesh, Shaders.planet, {
        preRender: function(params){
            Shaders.planet.planet = planet;
            Shaders.planet.emissive = planet.generator != null && planet.generator.isEmissive();
            Shaders.planet.lightDir.set(planet.solarSystem.position)
                .sub(planet.position)
                .rotate(Vec3.Y, planet.getRotation())
                .nor();
            Shaders.planet.ambientColor.set(planet.solarSystem.lightColor);
        }
    });
}

// Scripts run before JSON/HJSON content is parsed. ModContentLoadEvent fires after
// the planet exists, but before Planet.load() calls its meshLoader.
Events.on(ModContentLoadEvent, function(){
    try{
        var diamond = Vars.content.planet(diamondId);

        if(diamond == null){
            Log.err("[Erekir: Unknown Signal] Planet not found: @", diamondId);
            return;
        }

        diamond.meshLoader = prov(function(){
            return diamondCreatePlanetMesh(diamond);
        });

        Log.info("[Erekir: Unknown Signal] Installed octahedron asteroid mesh on @.", diamond.name);
    }catch(error){
        Log.err("[Erekir: Unknown Signal] Could not install Diamond mesh: @", error);
    }
});