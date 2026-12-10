// Copyright (c) 2022 Siemens

/**
 * @module js/mbmChangeNoticePopupUtils
 */
import awPromiseService from 'js/awPromiseService';
import appCtxService from 'js/appCtxService';
import utils from 'js/popupUtils';
import { DOMAPIs as dom } from 'js/domUtils';
import popupService from 'js/popupService';

let exports = {};
let _popupRef = null;
let _popupAction = null;
/**
 * show a manufacturing change popup with specified and options and binding context
 * @param {Object} options the popup configurations. Object with the following argument properties:
 *   {String} view - declView, define your view in declView
 *   {Object} subPanelContext - Optional. Used when some information needs to be passed on from parent context.
 * @returns {Promise} promise with the created popupRef element
 */
export let showManufacturingChangePopup = function( options ) {
    let popupWidth = window.innerWidth - 20;
    let popupHeight = window.innerHeight - 20;
    options.width = popupWidth;
    options.height = popupHeight;
    let deferred = awPromiseService.instance.defer();
    popupService.show( options ).then( function( popupRef ) {
        _popupRef = popupRef;
        appCtxService.updateCtx( 'mbmChangeNotice', {
            contextObject: options.subPanelContext.contextObject
        } );
        const popupEl = popupRef.panelEl;
        const popup = utils.getContainerElement( popupEl );
        dom.setStyles( popup, { top:10, left:10 } );
        popupRef.triggerHook( 'update' );
        deferred.resolve( popupRef );
    } );

    return deferred.promise;
};

/**
 * close popup by the popupEl or target event. null to force close all popups
 *
 * @param {Object | String} popupEl - the popupEl to close. accept native Element element or css selector
 * @param {Object} targetEvent - the targetEvent which trigger the invocation, specified for declarative usage
 *
 * @returns {Promise} promise with the close result, true or false
 */
export let hideManufacturingChangePopup = function( popupEl, targetEvent ) {
    if ( !( popupEl || targetEvent ) ) {
        popupEl = _popupRef;
        _popupRef = null;
        let contextObject = appCtxService.getCtx( 'mbmChangeNotice.contextObject' );

        appCtxService.updateCtx( 'mselected', [ contextObject ] );
        appCtxService.updateCtx( 'selected', contextObject );
        appCtxService.unRegisterCtx( 'mbmChangeNotice' );
    }
    return popupService.hide( popupEl, targetEvent );
};


export default exports = {
    showManufacturingChangePopup,
    hideManufacturingChangePopup
};
