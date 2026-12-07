// BluePixel 2.0: turn a sprite's blocks into Helvetic Script code.
// convertTarget(target) -> {code, converted: [topBlockIds], skipped: [{opcode, topId}]}
// Scripts with blocks Helvetic Script can't do yet are left as blocks (they keep running).

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const KEYWORDS = ['let', 'const', 'fn', 'return', 'if', 'else', 'while', 'for', 'in', 'break', 'continue', 'match', 'class', 'extends', 'self', 'super',
    'true', 'false', 'null', 'and', 'or', 'not', 'on', 'every', 'after', 'extern', 'use', 'as', 'is', 'try', 'catch', 'throw', 'await'];

class Unsupported extends Error {
    constructor (opcode) {
        super(opcode);
        this.opcode = opcode;
    }
}

const str = v => JSON.stringify(String(v)).replace(/\{/g, '{{').replace(/\}/g, '}}');
const num = v => {
    const s = String(v).trim();
    if (s !== '' && !isNaN(Number(s))) return String(Number(s));
    return str(v);
};
const safeName = (name, used) => {
    let n = String(name).replace(/%[snb]/g, ' ').trim().replace(/[^A-Za-z0-9_]+(.)?/g, (m, c) => (c ? c.toUpperCase() : ''));
    if (!n || !/^[A-Za-z_]/.test(n)) n = `f${n}`;
    n = n.charAt(0).toLowerCase() + n.slice(1);
    if (KEYWORDS.includes(n)) n += '1';
    if (used) {
        let k = n, i = 2;
        while (used.has(k)) k = n + i++;
        used.add(k);
        n = k;
    }
    return n;
};
const varRef = (bag, name) => (IDENT.test(name) && !KEYWORDS.includes(name) ? `${bag}.${name}` : `${bag}[${str(name)}]`);

class Converter {
    constructor (target) {
        this.target = target;
        this.blocks = target.blocks._blocks;
        this.procs = {}; // proccode -> {name, args}
        this.usedNames = new Set();
        this.loopVar = 0;
    }
    block (id) {
        return id ? this.blocks[id] : null;
    }
    field (b, name) {
        const f = b.fields && b.fields[name];
        return f ? f.value : '';
    }
    // value of an input: a literal from its shadow, or a reporter expression
    input (b, name, kind) {
        const inp = b.inputs && b.inputs[name];
        if (!inp) return kind === 'bool' ? 'false' : '0';
        const blk = this.block(inp.block);
        if (!blk) return kind === 'bool' ? 'false' : '0';
        if (blk.shadow) return this.literal(blk, kind);
        return this.expr(blk, kind);
    }
    literal (blk, kind) {
        const keys = Object.keys(blk.fields || {});
        const v = keys.length ? blk.fields[keys[0]].value : '';
        if (blk.opcode === 'text' || kind === 'text') return str(v);
        if (/^math_|^colour/.test(blk.opcode) || kind === 'num') return blk.opcode === 'colour_picker' ? str(v) : num(v);
        return str(v); // menus
    }
    menuValue (b, name) {
        const inp = b.inputs && b.inputs[name];
        const blk = inp && this.block(inp.block);
        if (!blk) return '""';
        if (!blk.shadow) return this.expr(blk);
        const keys = Object.keys(blk.fields || {});
        const v = keys.length ? blk.fields[keys[0]].value : '';
        if (v === '_mouse_') return '"mouse"';
        if (v === '_random_') return '"random"';
        if (v === '_edge_') return '"edge"';
        if (v === '_myself_') return 'self';
        if (v === '_stage_') return 'stage';
        return str(v);
    }
    expr (b, kind) {
        const op = b.opcode;
        const I = (n, k) => this.input(b, n, k);
        switch (op) {
        case 'motion_xposition': return 'self.x';
        case 'motion_yposition': return 'self.y';
        case 'motion_direction': return 'self.angle';
        case 'looks_size': return 'self.size';
        case 'looks_costumenumbername': return this.field(b, 'NUMBER_NAME') === 'name' ? 'self.costume' : 'self.costumeNumber';
        case 'looks_backdropnumbername': return this.field(b, 'NUMBER_NAME') === 'name' ? 'stage.backdrop' : 'stage.costumeNumber';
        case 'sound_volume': return 'self.volume';
        case 'sensing_touchingobject': return `self.touching(${this.menuValue(b, 'TOUCHINGOBJECTMENU')})`;
        case 'sensing_touchingcolor': return `self.touchingColor(${I('COLOR', 'text')})`;
        case 'sensing_distanceto': return `self.distanceTo(${this.menuValue(b, 'DISTANCETOMENU')})`;
        case 'sensing_keypressed': return `key(${this.menuValue(b, 'KEY_OPTION').replace(/ arrow"/, '"')})`;
        case 'sensing_mousedown': return 'mouse.down';
        case 'sensing_mousex': return 'mouse.x';
        case 'sensing_mousey': return 'mouse.y';
        case 'sensing_timer': return 'timer()';
        case 'sensing_answer': this.usesAnswer = true; return 'answer';
        case 'sensing_loudness': return 'loudness()';
        case 'sensing_username': return 'username()';
        case 'sensing_dayssince2000': return '((now() * 0 + Date.now() - 946684800000) / 86400000)';
        case 'operator_add': return `(${I('NUM1', 'num')} + ${I('NUM2', 'num')})`;
        case 'operator_subtract': return `(${I('NUM1', 'num')} - ${I('NUM2', 'num')})`;
        case 'operator_multiply': return `(${I('NUM1', 'num')} * ${I('NUM2', 'num')})`;
        case 'operator_divide': return `(${I('NUM1', 'num')} / ${I('NUM2', 'num')})`;
        case 'operator_mod': return `(${I('NUM1', 'num')} % ${I('NUM2', 'num')})`;
        case 'operator_random': {
            const a = I('FROM', 'num'), c = I('TO', 'num');
            return /\./.test(a + c) ? `random(${a}, ${c})` : `randint(${a}, ${c})`;
        }
        case 'operator_gt': return `(${I('OPERAND1', 'num')} > ${I('OPERAND2', 'num')})`;
        case 'operator_lt': return `(${I('OPERAND1', 'num')} < ${I('OPERAND2', 'num')})`;
        case 'operator_equals': return `(${I('OPERAND1', 'num')} == ${I('OPERAND2', 'num')})`;
        case 'operator_and': return `(${I('OPERAND1', 'bool')} and ${I('OPERAND2', 'bool')})`;
        case 'operator_or': return `(${I('OPERAND1', 'bool')} or ${I('OPERAND2', 'bool')})`;
        case 'operator_not': return `(not ${I('OPERAND', 'bool')})`;
        case 'operator_join': return `"{${I('STRING1', 'text')}}{${I('STRING2', 'text')}}"`.replace(/\{"((?:[^"\\{}]|\\.)*)"\}/g, '$1');
        case 'operator_letter_of': return `str(${I('STRING', 'text')})[${I('LETTER', 'num')} - 1]`;
        case 'operator_length': return `str(${I('STRING', 'text')}).length`;
        case 'operator_contains': return `str(${I('STRING1', 'text')}).lower().has(str(${I('STRING2', 'text')}).lower())`;
        case 'operator_round': return `round(${I('NUM', 'num')})`;
        case 'operator_mathop': {
            const x = I('NUM', 'num'), f = this.field(b, 'OPERATOR');
            const map = {abs: `abs(${x})`, floor: `floor(${x})`, ceiling: `ceil(${x})`, sqrt: `sqrt(${x})`, sin: `sin(${x} * PI / 180)`, cos: `cos(${x} * PI / 180)`,
                tan: `tan(${x} * PI / 180)`, asin: `(Math.asin(${x}) * 180 / PI)`, acos: `(Math.acos(${x}) * 180 / PI)`, atan: `(Math.atan(${x}) * 180 / PI)`,
                ln: `Math.log(${x})`, log: `Math.log10(${x})`, 'e ^': `Math.exp(${x})`, '10 ^': `(10 ** ${x})`};
            if (!map[f]) throw new Unsupported(`operator_mathop ${f}`);
            return map[f];
        }
        case 'data_variable': return varRef('vars', this.field(b, 'VARIABLE'));
        case 'data_listcontents': return `${varRef('lists', this.field(b, 'LIST'))}.join(" ")`;
        case 'data_itemoflist': return `${varRef('lists', this.field(b, 'LIST'))}[${I('INDEX', 'num')} - 1]`;
        case 'data_itemnumoflist': return `(${varRef('lists', this.field(b, 'LIST'))}.indexOf(${I('ITEM')}) + 1)`;
        case 'data_lengthoflist': return `${varRef('lists', this.field(b, 'LIST'))}.length`;
        case 'data_listcontainsitem': return `${varRef('lists', this.field(b, 'LIST'))}.has(${I('ITEM')})`;
        case 'argument_reporter_string_number':
        case 'argument_reporter_boolean': {
            const n = this.argNames && this.argNames[this.field(b, 'VALUE')];
            if (!n) throw new Unsupported(op);
            return n;
        }
        }
        throw new Unsupported(op);
    }
    // statements -> lines
    stack (id, ind) {
        const out = [];
        let b = this.block(id);
        while (b) {
            this.stmt(b, ind).forEach(l => out.push(l));
            b = this.block(b.next);
        }
        return out;
    }
    sub (b, name, ind) {
        const inp = b.inputs && b.inputs[name];
        return inp && inp.block ? this.stack(inp.block, ind) : [];
    }
    stmt (b, ind) {
        const I = (n, k) => this.input(b, n, k);
        const L = s => [ind + s];
        const op = b.opcode;
        switch (op) {
        case 'motion_movesteps': return L(`self.move(${I('STEPS', 'num')})`);
        case 'motion_turnright': return L(`self.turn(${I('DEGREES', 'num')})`);
        case 'motion_turnleft': return L(`self.turn(-${I('DEGREES', 'num')})`);
        case 'motion_goto': return L(`self.goto(${this.menuValue(b, 'TO')})`);
        case 'motion_gotoxy': return L(`self.goto(${I('X', 'num')}, ${I('Y', 'num')})`);
        case 'motion_glideto': return L(`await self.glide(${this.menuValue(b, 'TO')}, ${I('SECS', 'num')})`);
        case 'motion_glidesecstoxy': return L(`await self.glide(${I('X', 'num')}, ${I('Y', 'num')}, ${I('SECS', 'num')})`);
        case 'motion_pointindirection': return L(`self.point(${I('DIRECTION', 'num')})`);
        case 'motion_pointtowards': return L(`self.pointTowards(${this.menuValue(b, 'TOWARDS')})`);
        case 'motion_changexby': return L(`self.x += ${I('DX', 'num')}`);
        case 'motion_setx': return L(`self.x = ${I('X', 'num')}`);
        case 'motion_changeyby': return L(`self.y += ${I('DY', 'num')}`);
        case 'motion_sety': return L(`self.y = ${I('Y', 'num')}`);
        case 'motion_ifonedgebounce': return L('self.bounce()');
        case 'motion_setrotationstyle': return L(`// rotation style: ${this.field(b, 'STYLE')} (set it in the sprite's settings)`);
        case 'looks_sayforsecs': return L(`await self.say(${I('MESSAGE', 'text')}, ${I('SECS', 'num')})`);
        case 'looks_say': return L(`self.say(${I('MESSAGE', 'text')})`);
        case 'looks_thinkforsecs': return L(`await self.think(${I('MESSAGE', 'text')}, ${I('SECS', 'num')})`);
        case 'looks_think': return L(`self.think(${I('MESSAGE', 'text')})`);
        case 'looks_switchcostumeto': return L(`self.costume = ${this.menuValue(b, 'COSTUME')}`);
        case 'looks_nextcostume': return L('self.nextCostume()');
        case 'looks_switchbackdropto': return L(`stage.backdrop = ${this.menuValue(b, 'BACKDROP')}`);
        case 'looks_nextbackdrop': return L('stage.nextBackdrop()');
        case 'looks_changesizeby': return L(`self.size += ${I('CHANGE', 'num')}`);
        case 'looks_setsizeto': return L(`self.size = ${I('SIZE', 'num')}`);
        case 'looks_seteffectto': return L(`self.effect(${str(this.field(b, 'EFFECT').toLowerCase())}, ${I('VALUE', 'num')})`);
        case 'looks_cleargraphiceffects': return L('self.clearEffects()');
        case 'looks_show': return L('self.show()');
        case 'looks_hide': return L('self.hide()');
        case 'looks_gotofrontback': return L(this.field(b, 'FRONT_BACK') === 'front' ? 'self.front()' : 'self.back()');
        case 'sound_playuntildone': return L(`await self.playUntilDone(${this.menuValue(b, 'SOUND_MENU')})`);
        case 'sound_play': return L(`self.play(${this.menuValue(b, 'SOUND_MENU')})`);
        case 'sound_stopallsounds': return L('self.stopSounds()');
        case 'sound_setvolumeto': return L(`self.volume = ${I('VOLUME', 'num')}`);
        case 'sound_changevolumeby': return L(`self.volume += ${I('VOLUME', 'num')}`);
        case 'event_broadcast': return L(`send(${this.menuValue(b, 'BROADCAST_INPUT')})`);
        case 'event_broadcastandwait': return L(`await send(${this.menuValue(b, 'BROADCAST_INPUT')})`);
        case 'control_wait': return L(`wait(${I('DURATION', 'num')})`);
        case 'control_repeat': {
            const v = this.loopVar++ ? `i${this.loopVar}` : 'i';
            return [`${ind}for ${v} in 0..${I('TIMES', 'num')} {`, ...this.sub(b, 'SUBSTACK', `${ind}  `), `${ind}  nextFrame()`, `${ind}}`];
        }
        case 'control_forever': return [`${ind}while true {`, ...this.sub(b, 'SUBSTACK', `${ind}  `), `${ind}  nextFrame()`, `${ind}}`];
        case 'control_if': return [`${ind}if ${this.cond(b)} {`, ...this.sub(b, 'SUBSTACK', `${ind}  `), `${ind}}`];
        case 'control_if_else': return [`${ind}if ${this.cond(b)} {`, ...this.sub(b, 'SUBSTACK', `${ind}  `), `${ind}} else {`, ...this.sub(b, 'SUBSTACK2', `${ind}  `), `${ind}}`];
        case 'control_wait_until': return [`${ind}while not ${this.cond(b)} {`, `${ind}  nextFrame()`, `${ind}}`];
        case 'control_repeat_until': return [`${ind}while not ${this.cond(b)} {`, ...this.sub(b, 'SUBSTACK', `${ind}  `), `${ind}  nextFrame()`, `${ind}}`];
        case 'control_while': return [`${ind}while ${this.cond(b)} {`, ...this.sub(b, 'SUBSTACK', `${ind}  `), `${ind}  nextFrame()`, `${ind}}`];
        case 'control_stop': {
            const o = this.field(b, 'STOP_OPTION');
            if (o === 'all') return L('stopAll()');
            if (o === 'this script') return L('return');
            return L('self.stop()');
        }
        case 'control_create_clone_of': {
            const v = this.menuValue(b, 'CLONE_OPTION');
            return L(v === 'self' ? 'self.clone()' : `sprite(${v}).clone()`);
        }
        case 'control_delete_this_clone': return L('self.remove()');
        case 'sensing_askandwait': this.usesAnswer = true; return L(`answer = str(ask(${I('QUESTION', 'text')}))`);
        case 'sensing_resettimer': return L('resetTimer()');
        case 'data_setvariableto': return L(`${varRef('vars', this.field(b, 'VARIABLE'))} = ${I('VALUE')}`);
        case 'data_changevariableby': return L(`${varRef('vars', this.field(b, 'VARIABLE'))} = float(${varRef('vars', this.field(b, 'VARIABLE'))} ?? 0) + ${I('VALUE', 'num')}`);
        case 'data_showvariable': case 'data_hidevariable': case 'data_showlist': case 'data_hidelist':
            return L(`// ${op.replace('data_', '')}: use the checkbox next to it in the Variables list`);
        case 'data_addtolist': return L(`${varRef('lists', this.field(b, 'LIST'))}.push(${I('ITEM')})`);
        case 'data_deleteoflist': return L(`${varRef('lists', this.field(b, 'LIST'))}.splice(${I('INDEX', 'num')} - 1, 1)`);
        case 'data_deletealloflist': return L(`${varRef('lists', this.field(b, 'LIST'))} = []`);
        case 'data_insertatlist': return L(`${varRef('lists', this.field(b, 'LIST'))}.splice(${I('INDEX', 'num')} - 1, 0, ${I('ITEM')})`);
        case 'data_replaceitemoflist': return L(`${varRef('lists', this.field(b, 'LIST'))}[${I('INDEX', 'num')} - 1] = ${I('ITEM')}`);
        case 'procedures_call': {
            const p = this.procs[b.mutation && b.mutation.proccode];
            if (!p) throw new Unsupported('procedures_call');
            const ids = JSON.parse(b.mutation.argumentids || '[]');
            return L(`${p.name}(${ids.map(aid => this.input(b, aid)).join(', ')})`);
        }
        }
        throw new Unsupported(op);
    }
    cond (b) {
        const inp = b.inputs && b.inputs.CONDITION;
        const blk = inp && this.block(inp.block);
        return blk ? this.expr(blk, 'bool') : 'false';
    }
    hat (b) {
        const op = b.opcode;
        switch (op) {
        case 'event_whenflagclicked': return 'on start';
        case 'event_whenkeypressed': {
            const k = this.field(b, 'KEY_OPTION').replace(/ arrow$/, '');
            return k === 'any' ? 'on key' : `on key(${str(k)})`;
        }
        case 'event_whenthisspriteclicked': return 'on clicked';
        case 'event_whenstageclicked': return 'on click';
        case 'event_whenbroadcastreceived': return `on message(${str(this.field(b, 'BROADCAST_OPTION'))})`;
        case 'control_start_as_clone': return 'on cloned';
        }
        return null;
    }
    convert () {
        const tops = Object.keys(this.blocks).filter(id => this.blocks[id].topLevel && !this.blocks[id].shadow);
        // custom blocks first, so calls know their names
        tops.forEach(id => {
            const b = this.blocks[id];
            if (b.opcode !== 'procedures_definition') return;
            const proto = this.block(b.inputs.custom_block && b.inputs.custom_block.block);
            if (!proto || !proto.mutation) return;
            const names = JSON.parse(proto.mutation.argumentnames || '[]');
            this.procs[proto.mutation.proccode] = {name: safeName(proto.mutation.proccode, this.usedNames), args: names.map(n => safeName(n))};
        });
        const parts = [];
        const converted = [];
        const skipped = [];
        tops.forEach(id => {
            const b = this.blocks[id];
            this.loopVar = 0;
            try {
                let lines;
                if (b.opcode === 'procedures_definition') {
                    const proto = this.block(b.inputs.custom_block.block);
                    const p = this.procs[proto.mutation.proccode];
                    const names = JSON.parse(proto.mutation.argumentnames || '[]');
                    this.argNames = {};
                    names.forEach((n, i) => { this.argNames[n] = p.args[i]; });
                    lines = [`fn ${p.name}(${p.args.map(a => `${a}: any`).join(', ')}) {`, ...this.stack(b.next, '  '), '}'];
                    this.argNames = null;
                } else {
                    const h = this.hat(b);
                    if (!h) {
                        if (/^(event|control)_when|_when/.test(b.opcode)) throw new Unsupported(b.opcode);
                        return; // loose blocks that never run: leave them
                    }
                    lines = [`${h} {`, ...this.stack(b.next, '  '), '}'];
                }
                parts.push(lines.join('\n'));
                converted.push(id);
            } catch (e) {
                if (!(e instanceof Unsupported)) throw e;
                skipped.push({opcode: e.opcode, topId: id});
            }
        });
        let code = parts.join('\n\n');
        if (this.usesAnswer) code = `let answer = ""\n\n${code}`;
        return {code, converted, skipped};
    }
}

const hasBlocks = target => !!target && Object.keys(target.blocks._blocks).some(id => {
    const b = target.blocks._blocks[id];
    return b.topLevel && !b.shadow;
});

const convertTarget = target => new Converter(target).convert();

// Delete a whole script (a top block and everything under it).
const deleteScript = (target, topId) => {
    const blocks = target.blocks;
    blocks.deleteBlock(topId);
};

export {
    convertTarget,
    deleteScript,
    hasBlocks
};
