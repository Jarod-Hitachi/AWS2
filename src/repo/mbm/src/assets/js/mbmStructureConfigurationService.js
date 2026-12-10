// @<COPYRIGHT>@
// ==================================================
// Copyright 2021.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * @module js/mbmStructureConfigurationService
 */

import occMgmtServiceManager from 'js/aceServiceManager';
import appCtxService from 'js/appCtxService';
import eventBus from 'js/eventBus';
import cdm from 'soa/kernel/clientDataModel';
import { constants as mbmConstants } from 'js/mbmConstants';
import dataManagementService from 'soa/dataManagementService';
import epContextService from 'js/epContextService';
import awStateService from 'js/awStateService';
import mbmTreeService from 'js/mbmTreeService';
import mbmSubContextChangeService from 'js/mbmSubContextChangeService';
import mbmUtils from 'js/mbmUtils';
/**
 * This method will initialize the services in aceServiceManager service except aceStructureConfigurationService.
 * @param {Object} subPanelContext subPanelContext
 */
export function initialize(subPanelContext) {
    let contextKey = subPanelContext.provider.contextKey;
    let useAutoBookmark = subPanelContext.provider.useAutoBookmark;
    occMgmtServiceManager.initializeOccMgmtServices(contextKey, useAutoBookmark);
}
/**
 * This method will destroy the services initialized by aceServiceManager service
 * @param {Object} subPanelContext subPanelContext
 */
export function destroy(subPanelContext) {
    occMgmtServiceManager.destroyOccMgmtServices(subPanelContext);
}

/**
 * @param {Object} configData contains updated configuration Objects
 * @param {String} contextKey contains contextkey
 *
 */
export function reloadStructure(configdata, mbmContext, cspContext, occContext, chipsObj, updatedConfigurationFlag) {
    if (configdata) {
        let updatedObjects = getUpdatedObjects(configdata.saveEvents, updatedConfigurationFlag);
        if (updatedObjects.structureKey === occContext.viewKey) {
            let currentState = mbmUtils.getContextValue(occContext, mbmConstants.MBM_CURRENT_STATE);
            currentState.t_uid = updatedObjects.topElementUid;
            currentState.o_uid = updatedObjects.topElementUid;
            currentState.c_uid = updatedObjects.topElementUid;
            currentState.pci_uid = updatedObjects.pciObject;
            const objToUpdate = mbmUtils.getValueToUpdate(currentState, mbmConstants.MBM_CURRENT_STATE);
            let transientRequestPref = mbmUtils.getContextValue(occContext, 'transientRequestPref');
            transientRequestPref.jitterFreePropLoad = false;
            transientRequestPref.startFreshNavigation = false;
            if (transientRequestPref.hasOwnProperty('unsetPartitionScheme')) {
                delete transientRequestPref.unsetPartitionScheme;
            }
            objToUpdate.transientRequestPref = transientRequestPref;
            mbmUtils.updateValueToContext(occContext, objToUpdate);
            resetConfigContext(occContext);
            //hide all parts from graphics
            let isClear3DViewer = mbmUtils.getContextValue(mbmContext, mbmConstants.IS_CLEAR_3D_VIEWER);
            isClear3DViewer[occContext.viewKey] = true;
            const objToUpdate2 = mbmUtils.getValueToUpdate(isClear3DViewer, mbmConstants.IS_CLEAR_3D_VIEWER);
            mbmUtils.updateValueToContext(mbmContext, objToUpdate2);

            mbmTreeService.setFocusState(mbmContext, occContext);
            mbmSubContextChangeService.resetSubcontextDataLoadedFlagOnConfigurationToggle(cspContext);
            eventBus.publish('awDataNavigator.reset', { viewToReset: updatedObjects.structureKey });
            updateUrlParamAndContext(updatedObjects.structureKey, updatedObjects);
            if (updatedConfigurationFlag) {
                saveToggleState(updatedObjects.structureKey, updatedConfigurationFlag);
            }
            if (chipsObj) {
                mbmUtils.updateValueToContext(chipsObj, updatedObjects.configChipsObj);
            }
        }
    }
}

/**
 * @param {String} contextKey contextKey
 * @param {Object} updatedObjects
 */
function updateUrlParamAndContext(contextKey, updatedObjects) {
    updateUrlStateParam(updatedObjects.urlParam, updatedObjects.pciObject);
    updateUpdatedObjectsIncontext(updatedObjects, contextKey);
}

/**
 * @param {String} contextKey contextKey
 * @param {String} toggledConfigFlag updated togged flag
 */
function saveToggleState(contextKey, toggledConfigFlag) {
    const flagToUpdateInCtx = procesConfigurationFlag(toggledConfigFlag, contextKey);
    if (contextKey === 'ebomContext') {
        appCtxService.updatePartialCtx('epTaskPageContext.ebomStructureConfigFlags', flagToUpdateInCtx);
    } else if (contextKey === 'mbomContext') {
        appCtxService.updatePartialCtx('epTaskPageContext.mbomStructureConfigFlags', flagToUpdateInCtx);
    }
}
/**
 * @param {String} contextKey contains contextkey
 * @param {String} pci pci objectUid
 */
function updateUrlStateParam(urlParam, pci) {
    if (pci && urlParam && Array.isArray(urlParam)) {
        let params = { ...awStateService.instance.params };
        urlParam.forEach((urlParamName) => {
            params[urlParamName] = pci;
            awStateService.instance.go(awStateService.instance.current.name, params);
        });
    }
}

/**
 * @param {Object} updatedObjects contains updated configuration Objects uids
 * @param {String} contextKey contains contextkey
 */
function updateUpdatedObjectsIncontext(updatedObjects, contextKey) {
    if (contextKey === mbmConstants.EBOM_CONTEXT) {
        updateTopElementInPageContext('epTaskPageContext.ebomStructure', 'epPageContext.ebomStructure', 'epTaskPageContext.ebomPCI', updatedObjects.topBomLineUid, updatedObjects.pciObject);
    }
    if (contextKey === mbmConstants.MBOM_CONTEXT) {
        updateTopElementInPageContext('epTaskPageContext.mbomStructure', 'epPageContext.mbomStructure', 'epTaskPageContext.mbomPCI', updatedObjects.topBomLineUid, updatedObjects.pciObject);
    }
    if (contextKey === 'processStructure') {
        updateTopElementInPageContext('epTaskPageContext.processStructure', 'epPageContext.processStructure', 'epTaskPageContext.processPCI', updatedObjects.topBomLineUid, updatedObjects.pciObject);
    }
    if (contextKey === 'rootPlant') {
        updateTopElementInPageContext('epTaskPageContext.rootPlant', 'epPageContext.rootPlant', 'epTaskPageContext.plantPCI', updatedObjects.topBomLineUid, updatedObjects.pciObject);
    }
    if (contextKey === 'functionalPlan') {
        updateTopElementInPageContext('epTaskPageContext.functionalPlan', 'epPageContext.functionalPlan', 'epTaskPageContext.functionalPlanPCI', updatedObjects.topBomLineUid, updatedObjects.pciObject);
    }
}

/**
 * this method updated the ctx
 * @param {Object} topElementUid contains updated top BomLine Object uid
 * @param {Object} pciUid contains updated PCI Object uid
 *
 * @param {String} context contains contextkey to update in ctx
 * @param {String} pageContext contains pageContext key to update in ctx
 * @param {String} pci contains PCI Context key to update in ctx
 */
function updateTopElementInPageContext(context, pageContext, pci, topBomElementUid, pciUid) {
    dataManagementService.loadObjects([topBomElementUid, pciUid]).then(function () {
        let topBomElementObject = cdm.getObject(topBomElementUid);
        let pciObj = cdm.getObject(pciUid);
        appCtxService.updatePartialCtx(context, topBomElementObject);
        appCtxService.updatePartialCtx(pageContext, topBomElementObject);
        appCtxService.updatePartialCtx(pci, pciObj);
        let pciObjectToUpdate = pci.split('.');
        epContextService.setPageContext(pciObjectToUpdate[1], pciObj);
        let structureObjectToUpdate = pageContext.split('.');
        epContextService.setPageContext(structureObjectToUpdate[1], topBomElementObject);
        if (pciObjectToUpdate[1] === 'mbomPCI') {
            epContextService.setPageContext('productPCI', pciObj);
        }
    });
}

/**
 * updated the configContext for provided Context
 *
 * @param {Object} occContext occContext
 */
function resetConfigContext(occContext) {
    let configContext = { de: undefined, ei_uid: undefined, iro_uid: undefined, r_uid: undefined, ue: undefined };
    const objToUpdate = mbmUtils.getValueToUpdate(configContext, 'configContext');
    mbmUtils.updateValueToContext(occContext, objToUpdate);
}
/**
 * @param {Array} savedEvents contains array of updated configuration Objects
 *
 * @returns {Object} returns pci object and Top node
 */
function getUpdatedObjects(savedEvents, updatedConfigurationFlag) {
    let pciObject;
    let topElementUid;
    let topBomLineUid;
    let structureKey;
    let urlParam;
    let graphicsViewerKey;
    let configChipsObj = {};
    let context;
    //let urlParam =[];
    if (savedEvents && savedEvents.length > 0) {
        savedEvents.forEach((element) => {
            if (element.eventObjectUid.includes('Awb0ProductContextInfo')) {
                pciObject = element.eventObjectUid;
                if (element.eventData) {
                    urlParam = element.eventData;
                }
            }
            if (element.eventData && (element.eventData.includes('mbomStructureElement') || element.eventData.includes('ebomStructureElement'))) {
                topElementUid = element.eventObjectUid;
            }
            if (element.eventData && element.eventData.includes('ebomStructure')) {
                topBomLineUid = element.eventObjectUid;
                structureKey = mbmConstants.EBOM_CONTEXT;
                graphicsViewerKey = 'awDefaultViewer';
                if (!urlParam) {
                    urlParam = ['ebomPCI'];
                }
                context = 'ebomContext';
                configChipsObj.ebomPCI = { uid: pciObject };
                configChipsObj.ebomStructure = { uid: topBomLineUid };
                configChipsObj.ebomStructureConfigFlags = procesConfigurationFlag(updatedConfigurationFlag, context);
            }
            if (element.eventData && element.eventData.includes('processStructure')) {
                topBomLineUid = element.eventObjectUid;
                structureKey = 'processStructure';
            }
            if (element.eventData && element.eventData.includes('mbomStructure')) {
                topBomLineUid = element.eventObjectUid;
                structureKey = mbmConstants.MBOM_CONTEXT;
                graphicsViewerKey = 'awStructureCompareViewer';
                context = 'mbomContext';
                if (!urlParam) {
                    urlParam = ['mbomPCI'];
                }
                configChipsObj.mbomPCI = { uid: pciObject };
                configChipsObj.mbomStructure = { uid: topBomLineUid };
                configChipsObj.mbomStructureConfigFlags = procesConfigurationFlag(updatedConfigurationFlag, context);
            }
            if (element.eventData && element.eventData.includes('rootPlant')) {
                topBomLineUid = element.eventObjectUid;
                structureKey = 'rootPlant';
            }
            if (element.eventData && element.eventData.includes('functionalPlan')) {
                topBomLineUid = element.eventObjectUid;
                structureKey = 'functionalPlan';
            }
        });
    }
    return { pciObject, topElementUid, topBomLineUid, structureKey, urlParam, graphicsViewerKey, configChipsObj };
}

/**
 * updated the procesConfigurationFlag  for provided inputs
 *
 *  @param {Object} configFlag configFlag
 *  @param {String} contextKey contextKey
 *  @returns {Object} updatedConfigFlag
 */
function procesConfigurationFlag(configFlag, contextKey) {
    contextKey = contextKey === 'ebomContext' ? 'epTaskPageContext.ebomStructureConfigFlags' : 'epTaskPageContext.mbomStructureConfigFlags';
    let currentConfigFlag = appCtxService.getCtx(contextKey);
    Object.keys(configFlag).forEach((key, i) => {
        if (key === 'toggleShowUnconfigEff') {
            currentConfigFlag.show_unconfigured_effectivity = configFlag.toggleShowUnconfigEff === 'true' ? ['true'] : ['false'];
        } else if (key === 'toggleShowVariants') {
            currentConfigFlag.show_unconfigured_variants = configFlag.toggleShowVariants === 'true' ? ['true'] : ['false'];
        }
    });
    return currentConfigFlag;
}

export default {
    initialize,
    destroy,
    reloadStructure,
    procesConfigurationFlag
};
