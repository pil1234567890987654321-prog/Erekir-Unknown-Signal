// Erekir: Unknown Signal - Arcontur / Kontur
// Self-contained Mindustry v8 JS implementation inspired by Progressed Materials' TeslaTurret.
// Paste this entire file's contents directly into scripts/main.js where require("kontur") was.

var KONTUR_RANGE = 220;
var KONTUR_RELOAD = 40;
var KONTUR_CHECK_INTERVAL = 10;
var KONTUR_DAMAGE = 25;
var KONTUR_BOOST_DAMAGE = 45;
var KONTUR_MAX_TARGETS = 16;
var KONTUR_POWER = 3.5;
var KONTUR_LIGHTNING_COLOR = Color.valueOf("A9F2F1");

var konturSurgeItem = Items.surgeAlloy;
// Collect enemy units and enemy buildings inside the field.
// This uses Mindustry's built-in spatial index; no PMDamage.java helper is required.
function konturCollectTargets(build){
    var result = [];
    var cx = build.x;
    var cy = build.y;
    var ownTeam = build.team;

    Packages.mindustry.entities.Units.nearbyEnemies(ownTeam, cx, cy, KONTUR_RANGE, cons(function(unit){
        if(unit == null || unit.dead) return;
        result.push({entity: unit, isBuilding: false});
    }));

    Packages.mindustry.entities.Units.nearbyBuildings(cx, cy, KONTUR_RANGE, cons(function(other){
        if(other == null || other.dead || other.block == null) return;
        if(other.team == ownTeam) return;
        if(!Mathf.within(other.x, other.y, cx, cy, KONTUR_RANGE)) return;
        result.push({entity: other, isBuilding: true});
    }));

    // Prioritize the closest targets and keep the field readable.
    result.sort(function(a, b){
        var da = Mathf.dst2(cx, cy, a.entity.x, a.entity.y);
        var db = Mathf.dst2(cx, cy, b.entity.x, b.entity.y);
        return da - db;
    });

    if(result.length > KONTUR_MAX_TARGETS){
        result.length = KONTUR_MAX_TARGETS;
    }

    return result;
}

// Create a jagged, continuous lightning line using the built-in Fx.lightning effect.
// Fx.lightning expects a Seq<Vec2> containing absolute points along the bolt.
function konturCreateLightning(startX, startY, endX, endY){
    var dx = endX - startX;
    var dy = endY - startY;
    var length = Math.sqrt(dx * dx + dy * dy);

    if(length < 0.01) return;

    var segments = Math.max(4, Math.min(24, Math.ceil(length / 16)));
    var normalX = -dy / length;
    var normalY = dx / length;
    var points = new Packages.arc.struct.Seq();

    points.add(new Packages.arc.math.geom.Vec2(startX, startY));

    for(var i = 1; i < segments; i++){
        var t = i / segments;
        var envelope = Math.sin(Math.PI * t);
        var offset = Math.sin(i * 2.37 + Time.time * 0.19) * 7.5 * envelope;
        var px = startX + dx * t + normalX * offset;
        var py = startY + dy * t + normalY * offset;

        points.add(new Packages.arc.math.geom.Vec2(px, py));
    }

    points.add(new Packages.arc.math.geom.Vec2(endX, endY));

    Fx.lightning.at(startX, startY, 0, KONTUR_LIGHTNING_COLOR, points);
}

// Draw a persistent jagged lightning connection while a target remains in the field.
// The short Fx.lightning effect below is an additional impact flash on each damage pulse.
function konturDrawBeam(build, target, index){
    if(target == null || target.dead) return;

    var startX = build.x;
    var startY = build.y;
    var endX = target.x;
    var endY = target.y;
    var dx = endX - startX;
    var dy = endY - startY;
    var length = Math.sqrt(dx * dx + dy * dy);

    if(length < 0.01) return;

    var segments = 7;
    var normalX = -dy / length;
    var normalY = dx / length;
    var pointsX = [startX];
    var pointsY = [startY];

    for(var i = 1; i < segments; i++){
        var t = i / segments;
        var envelope = Math.sin(Math.PI * t);
        var offset = Math.sin(Time.time * 0.43 + i * 1.91 + index * 2.7) * 5.5 * envelope;
        pointsX.push(startX + dx * t + normalX * offset);
        pointsY.push(startY + dy * t + normalY * offset);
    }

    pointsX.push(endX);
    pointsY.push(endY);

    Draw.color(KONTUR_LIGHTNING_COLOR);
    Draw.alpha(0.82);
    Lines.stroke(1.8);
    for(var j = 0; j < pointsX.length - 1; j++){
        Lines.line(pointsX[j], pointsY[j], pointsX[j + 1], pointsY[j + 1], false);
    }

    Draw.color(Color.white);
    Draw.alpha(0.78);
    Lines.stroke(0.65);
    for(var k = 0; k < pointsX.length - 1; k++){
        Lines.line(pointsX[k], pointsY[k], pointsX[k + 1], pointsY[k + 1], false);
    }

    Draw.reset();
    Lines.stroke(1);
}

// Damage one selected target and draw a lightning bolt from the turret to it.
function konturStrikeTarget(build, entry, damage){
    if(entry == null || entry.entity == null) return false;

    var target = entry.entity;
    var isBuilding = entry.isBuilding;

    if(target.dead) return false;

    // Like Progressed Materials' TeslaTurret: plastanium can absorb the lightning.
    var absorber = Packages.mindustry.entities.Damage.findAbsorber(
        build.team,
        build.x,
        build.y,
        target.x,
        target.y
    );

    if(absorber != null){
        target = absorber;
        isBuilding = true;
    }

    if(target == null || target.dead) return false;

    // Keep the visual beam attached to the actual object hit by the discharge.
    entry.entity = target;
    entry.isBuilding = isBuilding;

    if(isBuilding){
        target.damage(build.team, damage);
    }else{
        target.damage(damage);
        target.apply(Packages.mindustry.content.StatusEffects.shocked, 60);
    }

    konturCreateLightning(build.x, build.y, target.x, target.y);
    Fx.hitLaserBlast.at(target.x, target.y, 0, KONTUR_LIGHTNING_COLOR);

    return true;
}

// The block itself is a custom Block, not PowerTurret.
// This follows the architecture used by the reference TeslaTurret implementation.
var kontur = extend(Block, "kontur", {
    // Show the field radius while placing the block.
    drawPlace: function(x, y, rotation, valid){
        this.super$drawPlace(x, y, rotation, valid);
        Drawf.dashCircle(
            x * Vars.tilesize + this.offset,
            y * Vars.tilesize + this.offset,
            KONTUR_RANGE,
            Pal.placing
        );
    }
});

kontur.size = 3;
kontur.health = 1400;
kontur.update = true;
kontur.solid = true;
kontur.destructible = true;
kontur.outlineIcon = true;
kontur.group = Packages.mindustry.world.meta.BlockGroup.turrets;
kontur.priority = Packages.mindustry.world.meta.TargetPriority.turret;
kontur.flags.add(Packages.mindustry.world.meta.BlockFlag.turret);
kontur.clipSize = (KONTUR_RANGE + 24) * 2;
kontur.placeOverlapRange = KONTUR_RANGE + 56;
kontur.fogRadius = Math.round(KONTUR_RANGE / Vars.tilesize);

kontur.consumePower(KONTUR_POWER);
kontur.consumeItem(konturSurgeItem).boost();

kontur.requirements(Category.turret, ItemStack.with(
    Items.copper, 150,
    Items.silicon, 100,
    Items.titanium, 60
));

// Create a separate Building instance for every placed Arcontur.
kontur.buildType = prov(function(){
    return extend(Building, kontur, {
        konturScanTimer: 0,
        konturReloadCounter: 0,
        konturTargets: [],
        nearby: false,

        // The block requests power only while at least one enemy is inside its field.
        shouldConsume: function(){
            return this.super$shouldConsume() && this.nearby;
        },

        updateTile: function(){
            // Periodically check whether the field contains any enemy targets.
            this.konturScanTimer += Time.delta;

            if(this.konturScanTimer >= KONTUR_CHECK_INTERVAL){
                this.konturScanTimer = 0;
                this.konturTargets = konturCollectTargets(this);
                this.nearby = this.konturTargets.length > 0;
            }

            if(!this.nearby || this.efficiency <= 0.0001) return;

            // Surge alloy boosts damage and accelerates the discharge cycle.
            var boosted = this.optionalEfficiency > 0;
            var damage = boosted ? KONTUR_BOOST_DAMAGE : KONTUR_DAMAGE;
            var reloadMultiplier = boosted ? 1 + konturSurgeItem.charge : 1;

            this.konturReloadCounter += this.edelta() * reloadMultiplier;

            if(this.konturReloadCounter < KONTUR_RELOAD) return;

            // Refresh targets at the moment of discharge so the turret never
            // zaps enemies that have already left the field.
            var targets = konturCollectTargets(this);

            if(targets.length == 0){
                this.konturTargets = [];
                this.nearby = false;
                return;
            }

            this.konturTargets = targets;
            this.konturReloadCounter %= KONTUR_RELOAD;

            var max = Math.min(KONTUR_MAX_TARGETS, targets.length);
            var hitCount = 0;

            for(var i = 0; i < max; i++){
                if(konturStrikeTarget(this, targets[i], damage)){
                    hitCount++;
                }
            }

            if(hitCount > 0){
                Sounds.spark.at(this.x, this.y, Mathf.random(0.9, 1.1));
                Fx.sparkShoot.at(this.x, this.y, 0, KONTUR_LIGHTNING_COLOR);
            }
        },

        drawSelect: function(){
            this.super$drawSelect();
            Drawf.dashCircle(this.x, this.y, KONTUR_RANGE, this.team.color);
        },

        draw: function(){
            this.super$draw();

            // A restrained field indicator, visible only while enemies are nearby.
            var active = this.nearby && this.efficiency > 0.0001;
            var pulse = 0.65 + 0.35 * Math.sin(Time.time / 7);

            if(active && this.konturTargets != null){
                for(var t = 0; t < this.konturTargets.length; t++){
                    var entry = this.konturTargets[t];
                    if(entry != null && entry.entity != null){
                        konturDrawBeam(this, entry.entity, t);
                    }
                }
            }

            if(active){
                Draw.color(KONTUR_LIGHTNING_COLOR);
                Draw.alpha(0.18 * pulse);
                Lines.stroke(0.9);

                for(var i = 0; i < 5; i++){
                    Lines.arc(
                        this.x,
                        this.y,
                        KONTUR_RANGE,
                        0.11,
                        i * 72 + Time.time * 0.22
                    );
                }
            }

            // The central emitter pulses while the turret is powered and active.
            Draw.color(KONTUR_LIGHTNING_COLOR);
            Draw.alpha(active ? 0.8 * pulse : 0.14);
            Lines.stroke(active ? 1.8 : 0.8);
            Lines.circle(this.x, this.y, active ? 5 + pulse * 2 : 3.5);
            Draw.reset();
            Lines.stroke(1);
        }
    });
});

Log.info("[KONTUR] Arcontur block registered.");