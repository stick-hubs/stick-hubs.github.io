// The code menu on the left of the Code tab: colour categories like the old blocks,
// and a search box. Click a piece of code (or drag it) to add it to your code.
import React from 'react';
import PropTypes from 'prop-types';
import classNames from 'classnames';
import {CATEGORIES, search} from './palette';
import styles from './run32-panel.css';

const firstLine = code => {
    const l = code.split('\n')[0];
    return code.indexOf('\n') >= 0 ? `${l} …` : l;
};

class CodeMenu extends React.Component {
    constructor (props) {
        super(props);
        this.state = {query: '', active: CATEGORIES[0].id};
        this.listRef = React.createRef();
        this.searchRef = React.createRef();
        this.heads = {};
        this.handleQuery = e => this.setState({query: e.target.value});
        this.handleKey = e => {
            if (e.key === 'Escape') this.setState({query: ''});
            if (e.key === 'Enter') {
                e.preventDefault();
                const r = search(this.state.query);
                if (r.length && this.state.query.trim()) {
                    this.add(r[0].code);
                    // stay in the search box, ready for the next search
                    const input = this.searchRef.current;
                    if (input) setTimeout(() => { input.focus(); input.select(); }, 0);
                }
            }
        };
        this.handleClear = () => {
            this.setState({query: ''});
            if (this.searchRef.current) this.searchRef.current.focus();
        };
        this.handleScroll = () => {
            if (this.state.query) return;
            const list = this.listRef.current;
            if (!list) return;
            let active = CATEGORIES[0].id;
            for (const c of CATEGORIES) {
                const h = this.heads[c.id];
                if (h && h.offsetTop - list.offsetTop <= list.scrollTop + 8) active = c.id;
            }
            if (active !== this.state.active) this.setState({active});
        };
    }
    focusSearch () {
        if (this.searchRef.current) {
            this.searchRef.current.focus();
            this.searchRef.current.select();
        }
    }
    add (code) {
        this.props.onAdd(code);
    }
    jump (id) {
        this.setState({query: '', active: id}, () => {
            const h = this.heads[id];
            const list = this.listRef.current;
            if (h && list) list.scrollTop = h.offsetTop - list.offsetTop;
        });
    }
    renderItem (item, cat, key) {
        return (
            <button
                className={styles.cmItem}
                draggable
                key={key}
                style={{borderLeftColor: cat.color}}
                title={item.code}
                onClick={() => this.add(item.code)} // eslint-disable-line react/jsx-no-bind
                onDragStart={e => e.dataTransfer.setData('text/plain', item.code)} // eslint-disable-line react/jsx-no-bind
            >
                <span className={styles.cmLabel}>{item.label}</span>
                <code style={{color: cat.color}}>{firstLine(item.code)}</code>
            </button>
        );
    }
    render () {
        const {query, active} = this.state;
        const q = query.trim();
        const results = q ? search(q) : null;
        return (
            <div className={styles.codeMenu}>
                <div className={styles.cmSearch}>
                    <span aria-hidden="true">{'🔍'}</span>
                    <input
                        aria-label="Search for code"
                        placeholder="Search: move, jump, score…"
                        ref={this.searchRef}
                        type="search"
                        value={query}
                        onChange={this.handleQuery}
                        onKeyDown={this.handleKey}
                    />
                    {query ? (
                        <button
                            aria-label="Clear search"
                            className={styles.cmClear}
                            onClick={this.handleClear}
                        >{'×'}</button>
                    ) : null}
                </div>
                <div className={styles.cmBody}>
                    <div className={styles.cmCats}>
                        {CATEGORIES.map(c => (
                            <button
                                className={classNames(styles.cmCat, {[styles.cmCatOn]: !q && active === c.id})}
                                key={c.id}
                                onClick={() => this.jump(c.id)} // eslint-disable-line react/jsx-no-bind
                            >
                                <span
                                    className={styles.cmDot}
                                    style={{background: c.color}}
                                />
                                {c.name}
                            </button>
                        ))}
                    </div>
                    <div
                        className={styles.cmList}
                        ref={this.listRef}
                        onScroll={this.handleScroll}
                    >
                        {results ? (
                            <React.Fragment>
                                <div className={styles.cmHint}>
                                    {results.length ?
                                        `${results.length} found. Click one to add it (Enter adds the first).` :
                                        `Nothing found for "${q}". Try another word, like move, say, sound or score.`}
                                </div>
                                {results.slice(0, 60).map((r, i) => this.renderItem(r, r.cat, i))}
                            </React.Fragment>
                        ) : CATEGORIES.map(c => (
                            <div key={c.id}>
                                <div
                                    className={styles.cmHead}
                                    ref={el => (this.heads[c.id] = el)} // eslint-disable-line react/jsx-no-bind
                                    style={{'--cat': c.color, 'backgroundColor': c.color}}
                                >{c.name}</div>
                                {c.items.map(([label, code], i) => this.renderItem({label, code}, c, i))}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }
}

CodeMenu.propTypes = {
    onAdd: PropTypes.func.isRequired
};

export default CodeMenu;
