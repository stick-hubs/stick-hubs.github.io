// BluePixel 2.0: the Code area. Each sprite has Helvetic Script (or JavaScript) code instead of blocks.
// Old projects' blocks can still be seen (read-only) and turned into Helvetic Script.
import React from 'react';
import PropTypes from 'prop-types';
import classNames from 'classnames';
import {create as createEditor} from '../../lib/sl-run32/editor.cjs.js';
import {Run32Bridge, onLog, clearLog, onCommand, checkCode} from '../../lib/sl-run32/index';
import {convertTarget, deleteScript, hasBlocks} from '../../lib/sl-run32/converter';
import {getWorkspace, onWorkspaceChange} from '../../lib/sl-workspace-registry';
import CodeMenu from './code-menu.jsx';
import styles from './run32-panel.css';

const DOCS = 'https://stick-hubs.github.io/run-docs.html';

const placeholderFor = (name, isStage) => (isStage ?
    `// Code for the Stage, in Helvetic Script.\n// Example:\n//   on start {\n//     self.backdrop = "backdrop1"\n//   }` :
    `// Code for ${name}, in Helvetic Script. Press the green flag to run it.\n// Example:\n//   on start {\n//     self.say("Hello!", 2)\n//   }\n//   on key("right") {\n//     self.move(10)\n//   }`);

const SNIPPETS = [
    ['When the green flag is clicked', 'on start {\n  \n}\n'],
    ['Every frame (like forever)', 'on frame {\n  \n}\n'],
    ['When a key is pressed', 'on key("space") {\n  \n}\n'],
    ['Move with the arrow keys', 'on frame {\n  if key("left") { self.x -= 5 }\n  if key("right") { self.x += 5 }\n  if key("up") { self.y += 5 }\n  if key("down") { self.y -= 5 }\n}\n'],
    ['Jump with gravity', 'on start {\n  self.gravity = 0.8\n  self.floor = -120\n}\n\non key("space") {\n  self.jump(12)\n}\n'],
    ['When this sprite is clicked', 'on clicked {\n  self.say("You clicked me!", 1)\n}\n'],
    ['Receive a message', 'on message("game over") {\n  self.hide()\n}\n'],
    ['Send a message', 'send("game over")\n'],
    ['Score variable', 'vars.score = 0\nvars.score += 1\n'],
    ['Make a clone', 'self.clone()\n\non cloned {\n  self.goto("random")\n}\n'],
    ['Touching another sprite', 'if self.touching(sprite("Apple")) {\n  \n}\n'],
    ['Every 2 seconds', 'every 2 {\n  \n}\n'],
    ['A function', 'fn name(value: int) -> int {\n  return value * 2\n}\n'],
    ['Physics: fall and bounce', 'on start {\n  physics.edges(true)\n  self.physics("box", "moving")\n  self.setPhysics("bounciness", 70)\n}\n'],
    ['Ragdoll stickman', 'on start {\n  self.ragdoll(true)\n}\non clicked {\n  self.throwRagdoll(randint(-10, 10), 15)\n}\n'],
    ['Weather and screen shake', 'on start {\n  effects.weather("rain")\n}\non key("space") {\n  effects.shake(10, 0.5)\n  self.burst("sparkles")\n}\n'],
    ['Touch controls for phones', 'on start {\n  touchControls("auto")\n}\n'],
    ['Online: join a room', 'on start {\n  online.join("my-game")\n}\non key("space") {\n  online.send("hello")\n}\non frame {\n  let m = online.message()\n  if m != "" { self.say(m) }\n}\n']
];

const ITEMS = ['self', 'sprite', 'stage', 'key', 'mouse', 'timer', 'resetTimer', 'send', 'beep', 'vars', 'lists', 'stopAll', 'nextFrame', 'loudness', 'username',
    'physics', 'effects', 'online', 'touchControls', 'touchButton']
    .map(n => ({label: n, type: 'variable'}))
    .concat(['move', 'turn', 'point', 'pointTowards', 'goto', 'glide', 'say', 'think', 'show', 'hide', 'nextCostume', 'nextBackdrop', 'effect', 'clearEffects',
        'front', 'back', 'touching', 'touchingColor', 'distanceTo', 'bounce', 'keepOnStage', 'jump', 'play', 'playUntilDone', 'stopSounds', 'clone', 'remove',
        'physics', 'noPhysics', 'push', 'setVelocity', 'spin', 'motor', 'setPhysics', 'physicsValue', 'onTheGround', 'hitStrength', 'hitWhat', 'isPhysical',
        'pin', 'spring', 'rod', 'unjoin', 'ragdoll', 'throwRagdoll', 'burst', 'gravity', 'edges', 'weather', 'stopWeather', 'shake', 'join', 'leave']
        .map(n => ({label: n, type: 'method'})))
    .concat(['x', 'y', 'angle', 'size', 'visible', 'costume', 'costumeNumber', 'backdrop', 'volume', 'vx', 'vy', 'gravity', 'onGround', 'floor']
        .map(n => ({label: n, type: 'property'})));

class Run32Panel extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            mode: 'code',
            targetId: null,
            targetName: '',
            isStage: false,
            lang: 'run32',
            errors: [],
            warnings: [],
            log: [],
            consoleOpen: true,
            hasBlocks: false,
            notice: null,
            showSnippets: false,
            showMenu: (() => { try { return localStorage.getItem('sl-code-menu') !== '0'; } catch (e) { return true; } })()
        };
        this.editorRef = React.createRef();
        this.handleTargets = this.handleTargets.bind(this);
        this.handleChange = this.handleChange.bind(this);
        this.handleCommand = this.handleCommand.bind(this);
        this.handleConvert = () => this.convert(false);
        this.handleShowBlocks = () => this.setMode('blocks');
        this.handleShowCode = () => this.setMode('code');
        this.handleToggleConsole = () => this.setState(s => ({consoleOpen: !s.consoleOpen}));
        this.handleClearConsole = () => clearLog();
        this.handleLang = e => this.setLang(e.target.value);
        this.handleTidy = () => this.editor.format();
        this.handleFind = () => this.editor.find();
        this.handleToggleSnippets = () => this.setState(s => {
            const showMenu = !s.showMenu;
            try { localStorage.setItem('sl-code-menu', showMenu ? '1' : '0'); } catch (e) { /* ignore */ }
            return {showMenu};
        });
        this.handleMenuAdd = code => this.editor.insertCode(code);
        this.menuRef = React.createRef();
        this.handleDismiss = () => this.setState({notice: null});
    }
    componentDidMount () {
        this.editor = createEditor(this.editorRef.current, {
            doc: '',
            placeholder: '',
            check: code => {
                const r = checkCode(code, this.state.lang);
                this.setState({errors: r.errors || [], warnings: r.warnings || []});
                return r;
            },
            completions: ITEMS,
            onChange: this.handleChange,
            onRun: () => this.props.vm.greenFlag()
        });
        this.props.vm.on('targetsUpdate', this.handleTargets);
        this.props.vm.on('workspaceUpdate', this.handleTargets);
        this.unsubLog = onLog(log => this.setState({log}));
        this.unsubCmd = onCommand(this.handleCommand);
        this.unsubWs = onWorkspaceChange(() => this.applyReadOnly());
        this.handleTargets();
        this.applyReadOnly();
    }
    componentWillUnmount () {
        this.props.vm.removeListener('targetsUpdate', this.handleTargets);
        this.props.vm.removeListener('workspaceUpdate', this.handleTargets);
        this.unsubLog();
        this.unsubCmd();
        this.unsubWs();
        this.flush();
        this.editor.destroy();
    }
    // BluePixel 2.0 edits code, not blocks: old blocks can be looked at but not changed.
    applyReadOnly () {
        if (!document.getElementById('sl2-readonly-blocks')) {
            const st = document.createElement('style');
            st.id = 'sl2-readonly-blocks';
            // no block palette in BluePixel 2.0: blocks are only shown for old projects
            st.textContent = '.blocklyFlyout, .blocklyFlyoutScrollbar, .blocklyToolboxDiv, .blocklyZoom { display: none !important; }';
            document.head.appendChild(st);
        }
        const ws = getWorkspace();
        if (ws && ws.workspace && ws.workspace.options) ws.workspace.options.readOnly = true;
    }
    target () {
        return this.props.vm.editingTarget;
    }
    handleTargets () {
        const t = this.target();
        if (!t) return;
        const blocks = hasBlocks(t);
        if (t === this.targetObj) {
            if (blocks !== this.state.hasBlocks) this.setState({hasBlocks: blocks});
            return;
        }
        this.flush();
        this.targetObj = t;
        const {code, lang} = Run32Bridge.getCode(t);
        this.loading = true;
        this.editor.value = code;
        this.editor.setPlaceholder(placeholderFor(t.getName(), t.isStage));
        this.loading = false;
        this.setState({
            targetId: t.id,
            targetName: t.getName(),
            isStage: t.isStage,
            lang,
            hasBlocks: blocks,
            mode: 'code',
            showSnippets: false,
            notice: blocks && !code.trim() ?
                {kind: 'info', text: `${t.getName()} has old blocks. They still run. You can look at them or turn them into Helvetic Script.`} : null
        });
    }
    handleChange (value) {
        if (this.loading) return;
        this.pending = {targetId: this.state.targetId, value, lang: this.state.lang};
        clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => this.flush(), 300);
    }
    flush () {
        clearTimeout(this.saveTimer);
        const p = this.pending;
        this.pending = null;
        if (!p) return;
        const t = this.props.vm.runtime.getTargetById(p.targetId);
        if (!t) return;
        Run32Bridge.setCode(t, p.value, p.lang);
        this.props.vm.runtime.emitProjectChanged();
    }
    setLang (lang) {
        if (lang === this.state.lang) return;
        this.setState({lang}, () => {
            const t = this.target();
            if (t && this.editor.value.trim()) {
                Run32Bridge.setCode(t, this.editor.value, lang);
                this.props.vm.runtime.emitProjectChanged();
            }
            // re-check with the new language
            this.editor.value = this.editor.value;
        });
    }
    setMode (mode) {
        this.flush();
        this.setState({mode});
        if (mode === 'blocks') this.applyReadOnly();
    }
    insert (text) {
        this.setState({showSnippets: false});
        this.editor.insert(text);
    }
    handleCommand (cmd) {
        if (cmd === 'tidy') this.editor.format();
        else if (cmd === 'search') this.setState({showMenu: true}, () => this.menuRef.current && this.menuRef.current.focusSearch());
        else if (cmd === 'find') this.editor.find();
        else if (cmd === 'convert') this.convert(false);
        else if (cmd === 'convertAll') this.convert(true);
        else if (cmd === 'blocks') this.setMode(this.state.hasBlocks ? 'blocks' : 'code');
        else if (cmd === 'code') this.setMode('code');
        else if (cmd === 'console') this.setState({consoleOpen: true});
        else if (cmd === 'lang:js') this.setLang('js');
        else if (cmd === 'lang:run32') this.setLang('run32');
        else if (cmd.indexOf('snippet:') === 0) this.insert(cmd.slice(8));
    }
    convert (all) {
        this.flush();
        const vm = this.props.vm;
        const targets = all ? vm.runtime.targets.filter(t => t.isOriginal) : [this.target()];
        let done = 0, kept = 0;
        const skippedNames = new Set();
        targets.forEach(t => {
            if (!t || !hasBlocks(t)) return;
            const res = convertTarget(t);
            if (!res.converted.length) {
                kept += res.skipped.length;
                res.skipped.forEach(s => skippedNames.add(s.opcode));
                return;
            }
            const old = Run32Bridge.getCode(t);
            const header = `// Turned into Helvetic Script from blocks by BluePixel 2.0`;
            const code = (old.code.trim() ? `${old.code.trim()}\n\n` : '') + `${header}\n${res.code}\n`;
            Run32Bridge.setCode(t, code, 'run32');
            res.converted.forEach(id => deleteScript(t, id));
            done += res.converted.length;
            kept += res.skipped.length;
            res.skipped.forEach(s => skippedNames.add(s.opcode));
        });
        vm.runtime.emitProjectChanged();
        vm.emitWorkspaceUpdate();
        const t = this.target();
        if (t) {
            this.loading = true;
            this.editor.value = Run32Bridge.getCode(t).code;
            this.loading = false;
        }
        const names = Array.from(skippedNames).slice(0, 4).join(', ');
        this.setState({
            mode: 'code',
            hasBlocks: hasBlocks(t),
            notice: done || kept ? {
                kind: kept ? 'warn' : 'ok',
                text: `${done} script${done === 1 ? '' : 's'} turned into Helvetic Script.` +
                    (kept ? ` ${kept} script${kept === 1 ? '' : 's'} stayed as blocks because Helvetic Script can't do ${names} yet. They still run.` : '')
            } : {kind: 'info', text: 'There were no blocks to turn into Helvetic Script.'}
        });
    }
    gotoEntry (e) {
        const t = this.props.vm.runtime.getSpriteTargetByName(e.target) || (this.props.vm.runtime.getTargetForStage().getName() === e.target ? this.props.vm.runtime.getTargetForStage() : null);
        if (t && t.id !== this.state.targetId) this.props.vm.setEditingTarget(t.id);
        if (e.line) setTimeout(() => this.editor.goto(e.line, 1), 60);
    }
    render () {
        const {mode, errors, warnings, log, consoleOpen, hasBlocks: blocks, notice, lang, targetName, showSnippets} = this.state;
        return (
            <React.Fragment>
                {mode === 'blocks' ? (
                    <div className={styles.blocksBanner}>
                        <span>{`Old blocks for ${targetName} (read-only). They still run.`}</span>
                        <button
                            className={styles.primary}
                            onClick={this.handleConvert}
                        >{'Turn into Helvetic Script'}</button>
                        <button onClick={this.handleShowCode}>{'Back to code'}</button>
                    </div>
                ) : null}
                <div
                    className={classNames(styles.panel, {[styles.hidden]: mode !== 'code'})}
                    aria-hidden={mode !== 'code'}
                >
                    <div className={styles.toolbar}>
                        <span className={styles.title}>
                            <span className={styles.logo}>{'LS'}</span>
                            {targetName}
                        </span>
                        <select
                            aria-label="Language"
                            className={styles.lang}
                            value={lang}
                            onChange={this.handleLang}
                        >
                            <option value="run32">{'Helvetic Script'}</option>
                            <option value="js">{'JavaScript'}</option>
                        </select>
                        <button
                            className={classNames({[styles.on]: this.state.showMenu})}
                            title="Show or hide the code menu"
                            onClick={this.handleToggleSnippets}
                        >{'☰ Code menu'}</button>
                        <button onClick={this.handleTidy}>{'Tidy'}</button>
                        <button
                            title="Find words in your own code"
                            onClick={this.handleFind}
                        >{'Find in my code'}</button>
                        {blocks ? <button onClick={this.handleShowBlocks}>{'Old blocks'}</button> : null}
                        <span className={styles.grow} />
                        <span className={classNames(styles.status, {[styles.bad]: errors.length})}>
                            {errors.length ? `${errors.length} problem${errors.length > 1 ? 's' : ''}` :
                                warnings.length ? `✔ OK (${warnings.length} tip${warnings.length > 1 ? 's' : ''})` : '✔ OK'}
                        </span>
                        <a
                            className={styles.help}
                            href={DOCS}
                            rel="noopener noreferrer"
                            target="_blank"
                        >{'Learn Helvetic Script'}</a>
                    </div>
                    <div className={styles.body}>
                        {this.state.showMenu && lang !== 'js' ? (
                            <CodeMenu
                                ref={this.menuRef}
                                onAdd={this.handleMenuAdd}
                            />
                        ) : null}
                        <div className={styles.main}>
                            {notice ? (
                                <div className={classNames(styles.notice, styles[notice.kind])}>
                                    <span>{notice.text}</span>
                                    {blocks && notice.kind === 'info' ? (
                                        <React.Fragment>
                                            <button onClick={this.handleShowBlocks}>{'Look at them'}</button>
                                            <button
                                                className={styles.primary}
                                                onClick={this.handleConvert}
                                            >{'Turn into Helvetic Script'}</button>
                                        </React.Fragment>
                                    ) : null}
                                    <button
                                        aria-label="Close"
                                        className={styles.x}
                                        onClick={this.handleDismiss}
                                    >{'×'}</button>
                                </div>
                            ) : null}
                            <div
                                className={styles.editor}
                                ref={this.editorRef}
                            />
                            <div className={classNames(styles.console, {[styles.closed]: !consoleOpen})}>
                                <div className={styles.consoleBar}>
                                    <button onClick={this.handleToggleConsole}>{consoleOpen ? '▾ Console' : '▸ Console'}</button>
                                    {log.some(e => e.kind === 'error') ? <span className={styles.bad}>{'errors'}</span> : null}
                                    <span className={styles.grow} />
                                    <button onClick={this.handleClearConsole}>{'Clear'}</button>
                                </div>
                                {consoleOpen ? (
                                    <div className={styles.consoleBody}>
                                        {log.length ? log.map((e, i) => (
                                            <div
                                                className={styles[e.kind] || ''}
                                                key={i}
                                                onClick={() => this.gotoEntry(e)} // eslint-disable-line react/jsx-no-bind
                                            >
                                                {e.kind === 'error' ? '✖ ' : e.kind === 'warn' ? '⚠ ' : ''}
                                                <b>{e.target}</b>
                                                {e.line ? <span className={styles.line}>{` line ${e.line}`}</span> : null}
                                                {`: ${e.message}`}
                                            </div>
                                        )) : <div className={styles.empty}>{'print(…) shows things here. Errors show up here too.'}</div>}
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    </div>
                </div>
            </React.Fragment>
        );
    }
}

Run32Panel.propTypes = {
    vm: PropTypes.shape({
        on: PropTypes.func,
        removeListener: PropTypes.func,
        editingTarget: PropTypes.object,
        runtime: PropTypes.object,
        greenFlag: PropTypes.func,
        emitWorkspaceUpdate: PropTypes.func,
        setEditingTarget: PropTypes.func
    }).isRequired
};

export default Run32Panel;
