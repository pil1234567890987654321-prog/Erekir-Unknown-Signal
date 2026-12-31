// Vesper: (1) ячейки больших крыльев красятся цветом команды и двигаются ТОЧНО так же, как сами крылья
//             (сдвиг moveX/moveY и поворот moveRot берутся прямо из частей в vesper.hjson),
//         (2) две точки, из которых идут лучи строительства (на малых крыльях).
// Подключение: в scripts/main.js добавь строку  require("vesper");
// В vesper.hjson должно стоять drawBuildBeam: false, а ячейки крыльев убраны из parts.
// Если поменяешь moveX / moveY / moveRot / weaponIndex у крыльев в hjson, здесь ничего менять не надо.

var VESPER_BUILD_X = 21;    // боковое смещение точек строительства (единицы игры, 8 = клетка)
var VESPER_BUILD_Y = 51.4;  // вперёд от центра
var VESPER_CELL_Z = 0.02;   // слой ячеек над крыльями

var vesperType = null, vesperLooked = false;
var vesperCellL = null, vesperCellR = null;
var vWingL = null, vWingR = null, vSmallL = null, vSmallR = null;
var VLayer = Packages.mindustry.graphics.Layer;
var VRegionPart = Packages.mindustry.entities.part.RegionPart;

// ищем часть юнита по суффиксу и читаем её параметры движения; если не нашли, берём запасные значения
function vesperInfo(suffix, defIdx, mx, my, mr){
    var found = null;
    try{
        vesperType.parts.each(cons(function(p){
            if(p instanceof VRegionPart && String(p.suffix) == suffix) found = p;
        }));
    }catch(e){ vesperErr("поиск части " + suffix, e); }
    if(found == null) return {idx: defIdx, mx: mx, my: my, mr: mr, ok: false};
    return {idx: Math.max(0, found.weaponIndex), mx: found.moveX, my: found.moveY, mr: found.moveRot, ok: true};
}

// прогресс (warmup) оружия, к которому привязана часть: ровно тот же, что у RegionPart
function vesperWarm(u, idx){
    try{ return Mathf.clamp(u.mounts[idx].warmup, 0, 1); }catch(e){ return 0; }
}

Events.run(Trigger.draw, run(function(){
    if(!vesperLooked){
        vesperLooked = true;
        vesperType = Vars.content.units().find(boolf(function(u){ return u.name.endsWith("-vesper"); }));
        if(vesperType != null){
            vesperCellL = Core.atlas.find(vesperType.name + "-wingbig-left-cell");
            vesperCellR = Core.atlas.find(vesperType.name + "-wingbig-right-cell");
            vWingL = vesperInfo("-wingbig-left", 1, -3, -1.5, 2);
            vWingR = vesperInfo("-wingbig-right", 0, 3, -1.5, -2);
            vSmallL = vesperInfo("-wingsmall-left", 5, 0, 3, 0);
            vSmallR = vesperInfo("-wingsmall-right", 4, 0, 3, 0);
        }
        Log.info("[vesper.js] type=@ крыло-лево(mount=@ x=@ y=@ rot=@ найдено=@) крыло-право(mount=@ x=@ y=@ rot=@ найдено=@) ячейка-лево=@ ячейка-право=@",
            vesperType,
            vWingL ? vWingL.idx : "-", vWingL ? vWingL.mx : "-", vWingL ? vWingL.my : "-", vWingL ? vWingL.mr : "-", vWingL ? vWingL.ok : "-",
            vWingR ? vWingR.idx : "-", vWingR ? vWingR.mx : "-", vWingR ? vWingR.my : "-", vWingR ? vWingR.mr : "-", vWingR ? vWingR.ok : "-",
            vesperCellL ? vesperCellL.found() : "-", vesperCellR ? vesperCellR.found() : "-");
    }
    if(vesperType == null) return;

    Groups.unit.each(cons(function(u){
        if(u.type != vesperType || u.dead || !u.isAdded()) return;

        // скрыт туманом войны: не рисуем (если проверка недоступна, просто рисуем)
        try{ if(Vars.state.rules.fog && u.inFogTo(Vars.player.team())) return; }catch(e){}

        var rot = u.rotation - 90, v = Tmp.v1;
        var z = (vesperType.lowAltitude ? VLayer.flyingUnitLow : VLayer.flyingUnit) + VESPER_CELL_Z;

        // ячейки больших крыльев: цвет команды, повторяют движение крыла (сдвиг + поворот)
        try{
            for(var s = -1; s <= 1; s += 2){
                var reg = (s < 0) ? vesperCellL : vesperCellR;
                var info = (s < 0) ? vWingL : vWingR;
                if(reg == null || !reg.found()) continue;
                var w = vesperWarm(u, info.idx);
                v.set(info.mx * w, info.my * w).rotate(rot);
                Draw.z(z);
                Draw.color(vesperType.cellColor(u));
                Draw.rect(reg, u.x + v.x, u.y + v.y, rot + info.mr * w);
                Draw.reset();
            }
        }catch(e){ vesperErr("ячейки", e); }

        // две точки строительства на концах малых крыльев (едут вперёд вместе с ними)
        try{
            for(var k = -1; k <= 1; k += 2){
                var sm = (k < 0) ? vSmallL : vSmallR;
                var by = VESPER_BUILD_Y + sm.my * vesperWarm(u, sm.idx) + Mathf.absin(Time.time, 3, 0.6);
                v.set(VESPER_BUILD_X * k, by).rotate(rot);
                u.drawBuildingBeam(u.x + v.x, u.y + v.y);
            }
        }catch(e){ vesperErr("лучи строительства", e); }
    }));
}));

var vesperErrCount = 0;
function vesperErr(what, e){
    if(vesperErrCount++ < 5) Log.err("[vesper.js] ошибка (@): @", what, e);
}
