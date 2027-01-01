// Erekir: Unknown Signal
// Intro sequence :)

require("diamond-octahedron");
require("cutscene");
require("solace");
require("prism");
require("vesper");
require("siliwall");
require("slagsteam");


Events.on(ContentInitEvent, e => {
    const granulate = Vars.content.getByName(
        ContentType.item,
        "erekir-lost-sectors-granulate"
    );

    const obsidian = Vars.content.getByName(
        ContentType.item,
        "erekir-lost-sectors-obsidian"
    );

    const resonite = Vars.content.getByName(
        ContentType.item,
        "erekir-lost-sectors-Resonite"
    );

    const cryxium = Vars.content.getByName(
        ContentType.item,
        "erekir-lost-sectors-cryxium"
    );

    // ищем slag в дереве Эрекира
    const slagParent = TechTree.all.find(n =>
        n.content == Liquids.slag &&
        isUnder(n, Planets.erekir.techTree)
    );

    // ищем cryxium в дереве Эрекира
    const cryxiumParent = TechTree.all.find(n =>
        n.content == cryxium &&
        isUnder(n, Planets.erekir.techTree)
    );

    // Granulate -> Obsidian
    if(granulate != null && obsidian != null && slagParent != null){
        const granulateNode = addNode(slagParent, granulate);
        addNode(granulateNode, obsidian);
    }else{
        print("[tech] не найден гранулят, обсидиан или родитель");
    }

    // Cryxium -> Resonite
    if(resonite != null && cryxiumParent != null){
        addNode(cryxiumParent, resonite);
    }else{
        print("[tech] не найден резонит или узел cryxium");
    }
});

function addNode(parent, item){
    const node = new TechTree.TechNode(parent, item, ItemStack.empty);

    node.objectives.add(new Objectives.Produce(item));
    item.shownPlanets.add(Planets.erekir);

    return node;
}

function isUnder(node, root){
    while(node != null){
        if(node == root) return true;
        node = node.parent;
    }

    return false;
}





Events.on(ContentInitEvent, () => {
const block = Vars.content.block("erekir-lost-sectors-pulsed-flux-flow-reactor");
if (block == null) { Log.err("реактор не найден"); return; }
    const ring = extend(DrawBlock, {
        draw(build) {
            const f = (Time.time / 90) % 1; // от 0 до 1 за 1,5 сек

            Draw.z(Layer.effect);
            Draw.color(Color.valueOf("4ab8ff"));
            Draw.alpha(build.warmup * (1 - f * f));
            Lines.stroke(2);
            Lines.poly(build.x, build.y, 8, f * 20, 22.5);
            Draw.reset();
        }
    });

    block.drawer = new DrawMulti(block.drawer, ring);
});

Events.on(ContentInitEvent, () => {
    const block = Vars.content.block("erekir-lost-sectors-pulsed-flux-flow-reactor");
    if (block == null) { Log.err("реактор не найден"); return; }

    const fluxVolume = 8;
    const plasmaVolume = 0.15;

    const ring = extend(DrawBlock, {
        draw(build) {
            if (build.warmup > 0.01) {
                Vars.control.sound.loop(Sounds.loopFlux, build, build.warmup * fluxVolume);
                Vars.control.sound.loop(Sounds.loopPulse, build, build.warmup * plasmaVolume);
            }

            const f = (Time.time / 90) % 1;

            Draw.z(Layer.effect);
            Draw.color(Color.valueOf("4ab8ff"));
            Draw.alpha(build.warmup * (1 - f * f));
            Lines.stroke(2);
            Lines.poly(build.x, build.y, 8, f * 20, 22.5);
            Draw.reset();
        }
    });

    block.drawer = new DrawMulti(block.drawer, ring);
});

//obsidian wall logic
Events.on(ContentInitEvent, () => {
    const wall = Vars.content.block("erekir-lost-sectors-obsidian-wall");
    if (wall == null) { Log.err("стена не найдена"); return; }

    wall.buildType = () => extend(Wall.WallBuild, wall, {
        heal() {},
        damaged() { return false; },

        draw() {
            this.super$draw();
            if (this.health >= this.maxHealth || this.block.size > 7) return;

            const lost = 1 - this.healthf();
            const stage = Mathf.clamp(Math.floor(lost * 8), 0, 7);
            const z = Draw.z();

            Draw.z(Layer.blockCracks);
            Draw.colorl(0.2, 0.1 + lost * 0.6);
            Draw.rect(Vars.renderer.blocks.cracks[this.block.size - 1][stage], this.x, this.y, (this.pos() % 4) * 90);
            Draw.color();
            Draw.z(z);
        }
    });
});





Events.on(ContentInitEvent, () => {
    const planet = Vars.content.planets().find(p => p.name.startsWith("erekir-lost-sectors-diamond"));
    if (planet == null) { Log.err("астероид не найден"); return; }

    Vars.content.blocks().each(b => {
        if (b.shownPlanets.contains(Planets.erekir)) b.shownPlanets.add(planet);
    });
});
