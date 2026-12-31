
// Erekir: Unknown Signal - Slag Steam Generator
// Mindustry v8 Build 160.8
// This script registers the block subclass BEFORE HJSON content is loaded.
// The matching content/blocks/power/slagsteam.hjson must NOT contain `type:`.

var SLAG_STEAM_GRANULATE_RATE = 2.50; // items per second at 100% efficiency
var SLAG_STEAM_GRANULATE_ID = "erekir-lost-sectors-granulate";

function slagSteamGetGranulate(){
    return Vars.content.getByName(
        ContentType.item,
        SLAG_STEAM_GRANULATE_ID
    );
}

// Register a ConsumeGenerator subclass that declares an item output.
var slagSteamGenerator = extend(ConsumeGenerator, "slagsteam", {

    outputsItems: function(){
        return true;
    },

    // Display the granulate as a real item output in the block information.
    setStats: function(){
        var hadItems = this.hasItems;
        this.hasItems = false;
        this.super$setStats();
        this.hasItems = hadItems;

        if(hadItems && this.itemCapacity > 0){
            this.stats.add(
                Stat.itemCapacity,
                this.itemCapacity,
                StatUnit.items
            );
        }

        var granulate = slagSteamGetGranulate();
        if(granulate != null){
            this.stats.add(
                Stat.output,
                StatValues.items(
                    60 / SLAG_STEAM_GRANULATE_RATE,
                    ItemStack.with(granulate, 1)
                )
            );
        }
    },

    // Keep default bars, but do not display a granulate inventory bar.
    setBars: function(){
        this.super$setBars();
    }
});

// IMPORTANT: these Block fields are @NoPatch in Mindustry 160.8.
// They must be set in JavaScript; HJSON values are ignored.
slagSteamGenerator.hasItems = true;
slagSteamGenerator.hasLiquids = true;
slagSteamGenerator.update = true;
slagSteamGenerator.itemCapacity = 30;
slagSteamGenerator.liquidCapacity = 180;

// Custom building stores granulate as output only. Do not call the vanilla
// ConsumeGeneratorBuild.updateTile(), because hasItems would make it call
// consume() periodically as if the stored granulate were fuel input.
slagSteamGenerator.buildType = prov(function(){
    return extend(ConsumeGenerator.ConsumeGeneratorBuild, slagSteamGenerator, {
        granulateProgress: 0,

        shouldConsume: function(){
            var granulate = slagSteamGetGranulate();
            if(!this.super$shouldConsume()) return false;
            if(granulate == null || this.items == null) return false;
            return this.items.get(granulate) < this.block.itemCapacity;
        },

        updateTile: function(){
            var granulate = slagSteamGetGranulate();

            // Try to unload before checking capacity, so a full buffer can recover.
            if(granulate != null && this.items != null){
                this.dump(granulate);
            }

            if(granulate == null || this.items == null){
                this.productionEfficiency = 0;
                this.warmup = Mathf.lerpDelta(
                    this.warmup,
                    0,
                    this.block.warmupSpeed
                );
                return;
            }

            var hasRoom = this.items.get(granulate) < this.block.itemCapacity;
            var valid = this.enabled && this.efficiency > 0 && hasRoom;

            this.warmup = Mathf.lerpDelta(
                this.warmup,
                valid ? 1 : 0,
                this.block.warmupSpeed
            );

            this.productionEfficiency = valid
                ? this.efficiency * this.efficiencyMultiplier
                : 0;

            this.totalTime += this.warmup * Time.delta;

            if(valid && this.block.generateEffect != null &&
                Mathf.chanceDelta(this.block.effectChance)){
                this.block.generateEffect.at(
                    this.x + Mathf.range(this.block.generateEffectRange),
                    this.y + Mathf.range(this.block.generateEffectRange)
                );
            }

            if(this.productionEfficiency <= 0.0001 || !hasRoom) return;

            // ConsumeGenerator powerProduction is per tick; item rate is per second.
            this.granulateProgress +=
                this.productionEfficiency *
                this.delta() *
                SLAG_STEAM_GRANULATE_RATE / 60;

            var wholeItems = Math.floor(this.granulateProgress);
            if(wholeItems > 0){
                var room = this.block.itemCapacity - this.items.get(granulate);
                var amount = Math.min(wholeItems, room);

                if(amount > 0){
                    this.items.add(granulate, amount);
                    this.granulateProgress -= amount;
                }
            }

            this.dump(granulate);
        },

        // The generator only outputs granulate; it must not accept item input.
        acceptItem: function(source, item){
            return false;
        }
    });
});

Log.info(
    "[SLAG-STEAM] Registered successfully. Granulate output: @ items/sec.",
    SLAG_STEAM_GRANULATE_RATE
);
