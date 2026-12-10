//@<COPYRIGHT>@
//==================================================
//Copyright 2022.
//Siemens Product Lifecycle Management Software Inc.
//All Rights Reserved.
//==================================================
//@<COPYRIGHT>@
/**
 * Placeholder plugin for standard text element
 */
import { ckeditor5ServiceInstance } from 'js/wiEditor.service';

const STANDARD_TEXT_ELEMENT = 'stx';
const DIVISION_ELEMENT = 'div';

const STANDARD_TEXT_PLACEHOLDER_CLASS = 'aw-epInstructionsEditor-standardTextPlaceholder';

export default class WIStandardTextPlaceholder extends ckeditor5ServiceInstance.Plugin {
    static get requires() {
        return [ ckeditor5ServiceInstance.Widget ];
    }
    init() {
        this._defineSchema();
        this._defineConverters();
        this.editor.editing.mapper.on(
            'viewToModelPosition',
            ckeditor5ServiceInstance.viewToModelPositionOutsideModelElement(
                this.editor.model, viewElement => viewElement.hasClass( STANDARD_TEXT_PLACEHOLDER_CLASS ) )
        );
    }

    _defineSchema() {
        const schema = this.editor.model.schema;

        schema.register( STANDARD_TEXT_ELEMENT, {
            allowWhere: '$block',
            isObject: true,
            allowAttributes: [ 'uid', 'name', 'occ' ]
        } );

        schema.register( DIVISION_ELEMENT, {
            allowIn: STANDARD_TEXT_ELEMENT,
            isLimit: true,
            allowAttributes: [ 'content' ]
        } );
    }

    _defineConverters() {
        const conversion = this.editor.conversion;

        conversion.for( 'upcast' ).elementToElement( {
            view: {
                name: STANDARD_TEXT_ELEMENT,
                classes: [ STANDARD_TEXT_PLACEHOLDER_CLASS ]
            },
            model: ( viewElement, { writer: modelWriter } ) => {
                const uid = viewElement._attrs.get( 'uid' );
                const name = viewElement._attrs.get( 'name' );
                const occ = viewElement._attrs.get( 'occ' );

                if( occ ) {
                    return modelWriter.createElement( STANDARD_TEXT_ELEMENT, { uid, name, occ } );
                }
                return modelWriter.createElement( STANDARD_TEXT_ELEMENT, { uid, name } );
            }
        } );
        conversion.for( 'dataDowncast' ).elementToElement( {
            model: STANDARD_TEXT_ELEMENT,
            view: ( modelItem, { writer: viewWriter } ) => createStxPlaceholderView( modelItem, viewWriter )
        } );
        conversion.for( 'editingDowncast' ).elementToElement( {
            model: STANDARD_TEXT_ELEMENT,
            view: ( modelItem, { writer: viewWriter } ) => {
                const widgetElement = createStxPlaceholderView( modelItem, viewWriter );
                return ckeditor5ServiceInstance.toWidget( widgetElement, viewWriter );
            }
        } );
        conversion.for( 'upcast' ).elementToElement( {
            view: {
                name: DIVISION_ELEMENT
            },
            model: ( viewElement, { writer: modelWriter } ) => {
                let content = '';



                for ( const child of viewElement.getChildren() ) {
                    if ( child.is( 'text' ) ) {
                        content += child.data;
                    }
                }

                return modelWriter.createElement( DIVISION_ELEMENT, { content, bold: true } );
            }
        } );

        conversion.for( 'editingDowncast' ).elementToElement( {
            model: DIVISION_ELEMENT,
            view: ( modelItem, { writer: viewWriter } ) => {
                return createPlaceholderView( modelItem, viewWriter );
            }
        } );

        conversion.for( 'dataDowncast' ).elementToElement( {
            model: DIVISION_ELEMENT,
            view: ( modelItem, { writer: viewWriter } ) => createPlaceholderView( modelItem, viewWriter )
        } );

        /**
         *
         * @param {Object} modelItem model item
         * @param {Object} viewWriter view writer
         * @returns {object} placeholder view
         */
        function createStxPlaceholderView( modelItem, viewWriter ) {
            const uid = modelItem.getAttribute( 'uid' );
            const name = modelItem.getAttribute( 'name' );

            let attributes = {
                class: STANDARD_TEXT_PLACEHOLDER_CLASS,
                uid: uid,
                name: name
            };

            const occ = modelItem.getAttribute( 'occ' );
            if( occ ) {
                attributes.occ = occ;
            }
            const placeholderView =  viewWriter.createContainerElement( STANDARD_TEXT_ELEMENT, attributes );           
            return addCssToPlaceholder(placeholderView, name, uid);
        }
        /**
         *
         * @param {Object} modelItem model item
         * @param {Object} viewWriter view writer
         * @returns {object} placeholder view
         */
        function createPlaceholderView( modelItem, viewWriter ) {
            let content = modelItem.getAttribute( 'content' );
            let placeholderView;
            let innerText;
            if( content === undefined || content === '' ) {
                content = '';
                placeholderView = viewWriter.createContainerElement( DIVISION_ELEMENT, {
                    isAllowedInsideAttributeElement: true
                } );
                innerText = viewWriter.createText( '\u00A0' );
            }else{
                placeholderView = viewWriter.createContainerElement( DIVISION_ELEMENT, {
                    style: 'font-weight: bold'
                }, {
                    isAllowedInsideAttributeElement: true
                } );
                innerText = viewWriter.createText(  content  );
            }



            viewWriter.insert( viewWriter.createPositionAt( placeholderView, 0 ), innerText );

            return placeholderView;
        }

        function addCssToPlaceholder(placeholderView,name, uid){
            const style = document.createElement( 'style' );
            document.head.appendChild( style );
            const styleSheet = style.sheet;
            const uidWithDateWithoutSpecialChar = `${uid.replace( /[^a-zA-Z0-9 ]/g, '' ).trim()}_${Date.now()}`;
            const standardTextPlaceholderStyleClass = `.${STANDARD_TEXT_PLACEHOLDER_CLASS}_${uidWithDateWithoutSpecialChar} {
                display: block;
             }`;
            const standardTextPlaceholderStyleHoverClass = `.${STANDARD_TEXT_PLACEHOLDER_CLASS}_${uidWithDateWithoutSpecialChar}:hover::before {                 
                content: "${name}";
             }`;
            styleSheet.insertRule( standardTextPlaceholderStyleClass, styleSheet.cssRules.length );
            styleSheet.insertRule( standardTextPlaceholderStyleHoverClass, styleSheet.cssRules.length );
            placeholderView._addClass( `${STANDARD_TEXT_PLACEHOLDER_CLASS}_${uidWithDateWithoutSpecialChar}` );
            return placeholderView;
        }
    }
}


