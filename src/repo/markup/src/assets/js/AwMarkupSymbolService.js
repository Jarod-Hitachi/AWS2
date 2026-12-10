/* eslint-disable sonarjs/cognitive-complexity */
/* eslint-disable no-nested-ternary */
/* eslint-disable jsx-a11y/click-events-have-key-events*/
/* eslint-disable jsx-a11y/no-static-element-interactions*/
// Copyright (c) 2024 Siemens

import { convertToHtml } from 'js/reactHelper';
import markupModel from 'js/MarkupModel';
import markupOperation from 'js/MarkupOperation';

export const awMarkupSymbolRenderFunction = ( props ) => {
    const { data, dispatch } = props.viewModel;
    const groups = [];
    let size = 32;
    let symbolSvg = '';
    let symbolTexts = [];

    if( props.list ) {
        props.list.forEach( sym => {
            if( sym.symbolGroup && !groups.includes( sym.symbolGroup ) ) {
                groups.push( sym.symbolGroup );
            }
        } );
        size = props.prop && props.prop.dbValue || props.size || 32;
    } else if( props.prop && props.prop.value ) {
        symbolSvg = props.prop.value;
        let text = symbolSvg.match( /<text[^>]*>([^{}<]*)<\/text>/ );
        while( text ) {
            const newText = text[0].replace( '>' + text[1] + '<', '>{' + symbolTexts.length + '}<' );
            symbolSvg = symbolSvg.replace( text[0], newText );
            symbolTexts.push( text[1] );
            text = symbolSvg.match( /<text[^>]*>([^{}<]*)<\/text>/ );
        }
    }

    const selected = ( ev, symbol ) => {
        if( props.selectable === 'single' || props.selectable === 'click' ) {
            props.list.forEach( sym => sym.selected = false );
            symbol.selected = props.selectable === 'single';
            if( props.action ) {
                markupModel.setCurrentSymbols( [ symbol ] );
                props.action();
            }
        } else if( props.selectable === 'multiple' ) {
            if( ev.ctrlKey ) {
                symbol.selected = !symbol.selected;
            } else if( ev.shiftKey && props.list.find( sym =>
                sym.selected && sym.symbolGroup === symbol.symbolGroup
            ) ) {
                let hitSelected = false;
                let hitShifted = false;
                props.list.forEach( sym => {
                    if( sym.selected && sym.symbolGroup === symbol.symbolGroup ) {
                        hitSelected = true;
                    } else if( sym === symbol ) {
                        hitShifted = true;
                        symbol.selected = true;
                    } else if( hitSelected && !hitShifted || !hitSelected && hitShifted ) {
                        sym.selected = true;
                    }
                } );
            } else {
                props.list.forEach( sym => sym.selected = false );
                symbol.selected = true;
            }

            if( props.action ) {
                markupModel.setCurrentSymbols( props.list.filter( sym => sym.selected ) );
                props.action();
            }
        }
    };

    const renderOneSymbol = sym => {
        const className = sym.selected ? 'aw-state-selected' : '';
        const style = { display: 'inline-block' };
        return (
            <span title={sym.symbolName } className={className} style={style}
                draggable={props.draggable} onDragStart={handleDrag} onClick={ ( ev ) => selected( ev, sym )}>
                { convertToHtml( markupModel.setSvgSize( sym.comment, size ) ) }
            </span>
        );
    };

    const renderSymbolsInOneGroup = group => {
        if( !data.collapsed[ group ] ) {
            return (
                <div>
                    { props.list.map( sym => {
                        return sym.symbolGroup === group ? renderOneSymbol( sym ) : '';
                    } ) }
                </div>
            );
        }

        return '';
    };

    const renderOneGroup = group => {
        const collapsed = data.collapsed[ group ];
        const rotate = collapsed ? 'rotate(-90, 6, 6)' : '';
        const toggleGroup = () => {
            dispatch( { path: 'data.collapsed[' + group + ']', value: !collapsed } );
        };

        return (
            <div>
                <div className='sw-row sw-sectionTitle aw-markup-symbolGroupTitle aw-layout-collapsiblePanelSectionTitle collapsible'
                    onClick={toggleGroup}>
                    <svg width='16' height='12'>
                        <polygon className='aw-theme-iconOutline' fill='#464646' points='2,4 6,10 10,4' transform={rotate}>
                        </polygon>
                    </svg>
                    <span className='aw-ui-filterCategoryLabel aw-ui-filterCategoryLabelEnabled'>{group}</span>
                </div>
                { renderSymbolsInOneGroup( group ) }
            </div>
        );
    };

    const handleDrag = ( ev ) => {
        const svg = ev.target.getElementsByTagName( 'svg' )[0];
        ev.dataTransfer.setDragImage( svg, svg.clientWidth / 2, svg.clientHeight / 2 );
        ev.dataTransfer.effectAllowed = 'move';

        const symbols = props.list.filter( sym => {
            return sym.selected || sym.symbolName === ev.target.title;
        } );
        markupModel.setCurrentSymbols( symbols );
        markupOperation.setTool( 'shape', 'symbol' );
        markupOperation.setPositionMarkup( symbols[0] );
    };

    const renderList = () => {
        return groups.length > 0 ? groups.map( g => renderOneGroup( g ) ) :
            props.list ? props.list.map( sym => renderOneSymbol( sym ) ) : '';
    };

    const replaceText = () => {
        let newSvg = symbolSvg;
        symbolTexts.forEach( ( t, i ) => {
            newSvg = newSvg.replace( '{' + i + '}', t );
        } );

        return newSvg;
    };

    const changed = ( e ) => {
        if( e.currentTarget ) {
            const parent = e.currentTarget.parentElement;
            const index = Array.from( parent.children ).indexOf( e.currentTarget );
            symbolTexts[ index ] = e.currentTarget.value;

            props.prop.update( replaceText() );
        }
    };

    const renderEdit = () => {
        if( symbolSvg.length > 0 ) {
            return (
                <div className='aw-widgets-propertyContainer'>
                    <div className='sw-property-name'>{props.prop.label}</div>
                    <div className='sw-row'>
                        <div className='aw-markup-symbol'>
                            { convertToHtml( replaceText() ) }
                        </div>
                        <div className='aw-markup-symbol'>
                            {
                                symbolTexts.map( t => {
                                    return (
                                        <input type='text' size='6' value={t} onChange={changed}/>
                                    );
                                } )
                            }
                        </div>
                    </div>
                </div>
            );
        }

        return '';
    };

    return (
        <div>
            { renderList() }
            { renderEdit() }
        </div>
    );
};
