// Copyright 2018 Siemens Product Lifecycle Management Software Inc.

/* global define */

/**
 * An utility that manages Substitutes related processing<br>
 * Note: This module does not return an API object. The API is only available when the service defined this module is
 * injected by AngularJS.
 *
 * @module js/variantMatrixsubstitutesService
 */

import _appCtxSvc from 'js/appCtxService';
import _clipboardSvc from 'js/clipboardService';
import eventBus from 'js/eventBus';
import iconSvc from 'js/iconService';
import logger from 'js/logger';
import _tcCommandVisibilityService from 'js/tcCommandVisibilityService';
import prepareDS from 'js/variantMatrixPrepareDataService';
import _vmoSVC from 'js/viewModelObjectService';
import _ from 'lodash';
import _soaSvc from 'soa/kernel/soaService';
import _propertyPolicySvc from 'soa/kernel/propertyPolicyService'

'use strict';

var exports = {};

var _xrtObjectPropertyPolicy = {
    "types": [{
        "name": "BusinessObject",
        "properties": [{
            "name": "awp0CellProperties"
        }]
    }, {
        "name": "BOMLine",
        "properties": [{
            "name": "bl_revision"
        }]
    }, {
        "name": "Awp0XRTObjectSetRow",
        "properties": [{
            "name": "awp0Target"
        }, {
            "name": "awp0IsCutAllowed"
        }, {
            "name": "awp0Primary"
        }, {
            "name": "awp0Relation"
        }, {
            "name": "awp0Secondary"
        }, {
            "name": "awp0RelationTypeName"
        }, {
            "name": "awp0RelationTypeDisplayName"
        }, {
            "name": "awp0RefPropertyName"
        }]
    }, {
        "name": "TC_Project",
        "properties": [{
                "name": "project_id"
            },

            {
                "name": "project_name"
            }
        ]
    }, {
        "name": "CreateInput",
        "modifiers": [{
            "name": "includeIsModifiable",
            "Value": "true"
        }]
    }]
};

export let processAddSubstitutesInput = function (data) {
    data.selectedObject = _appCtxSvc.ctx.selected;
    var substitute = {};
    data.substitutes = [];
    var selectedSubstitutes = [];
    if (typeof data.createdMainObject === "undefined" || data.createdMainObject === null) {
        for (var i = 0; i < data.sourceObjects.length; i++) {
            substitute = {};
            substitute.type = data.sourceObjects[i].type;
            substitute.uid = data.sourceObjects[i].uid;

            selectedSubstitutes.push(substitute);
            data.substitutes.push(data.sourceObjects[i]);
        }
    } else {
        substitute = {};
        substitute.type = data.createdMainObject.type;
        substitute.uid = data.createdMainObject.uid;

        selectedSubstitutes.push(substitute);
        data.substitutes.push(data.createdMainObject);
    }

    data.substitutesToBeAdded = selectedSubstitutes;
    eventBus.publish("addSubstitute");
};

export let removeSubstitute = function (puid, ptype, suid, stype) {

    var selectedSubstitutes = [];
    var substitute = {};
    substitute.type = stype;
    substitute.uid = suid;
    selectedSubstitutes.push(substitute);
    var soaInput = {};
    soaInput.inputData = {};
    soaInput.inputData.element = {};
    soaInput.inputData.element.uid = puid;
    soaInput.inputData.element.type = ptype;
    soaInput.inputData.substitutesToBeRemoved = selectedSubstitutes;
    _soaSvc.postUnchecked("Internal-ActiveWorkspaceBom-2018-05-OccurrenceManagement", "removeSubstitutes",
        soaInput).then(function (response) {

            if (response.plain) {
                /* var eventData = {};
                eventData.refreshLocationFlag = false;
                eventData.relations = "";
                eventData.relatedModified = [];
                eventData.relatedModified[ 0 ] = selectedObject;
                eventBus.publish( "cdm.relatedModified", eventData ); */

                // var locationContext = appCtxService.getCtx("locationContext");
                //locationContext.
                eventBus.publish("variantMatrix.saveCompleted", response);
            }

            if (response.partialErrors) {
                var saveErr = response.ServiceData.partialErrors[0].errorValues[0];
                eventBus.publish("VariantMatrix.SaveError", saveErr);
                eventBus.publish("variantMatrix.saveCompleted", response);
            }
        });
};

export let addSubstitute = function (puid, ptype, suid, stype) {

    var selectedSubstitutes = [];
    var substitute = {};
    substitute.type = stype;
    substitute.uid = suid;
    selectedSubstitutes.push(substitute);
    var soaInput = {};
    soaInput.inputData = {};
    soaInput.inputData.element = {};
    soaInput.inputData.element.uid = puid;
    soaInput.inputData.element.type = ptype;
    soaInput.inputData.substitutesToBeAdded = selectedSubstitutes;
    console.log("add substitute" + selectedSubstitutes)
    _soaSvc.postUnchecked("Internal-ActiveWorkspaceBom-2018-05-OccurrenceManagement", "addSubstitutes",
        soaInput).then(function (response) {

            if (response.plain) {
                /* var eventData = {};
                eventData.refreshLocationFlag = false;
                eventData.relations = "";
                eventData.relatedModified = [];
                eventData.relatedModified[ 0 ] = selectedObject;
                eventBus.publish( "cdm.relatedModified", eventData ); */

                // var locationContext = appCtxService.getCtx("locationContext");
                //locationContext.
                eventBus.publish("variantMatrix.saveCompleted", response);
            }

            if (response.partialErrors) {
                var saveErr = response.ServiceData.partialErrors[0].errorValues[0];
                eventBus.publish("VariantMatrix.SaveError", saveErr);
                eventBus.publish("variantMatrix.saveCompleted", response);
            }
        });
};

export let removeSubstitutes = function (selectedObject, arrOfSubstitutes) {
    _clipboardSvc.setContents(arrOfSubstitutes);

    var selectedSubstitutes = [];
    for (var i = 0; i < arrOfSubstitutes.length; i++) {
        var substitute = {};
        substitute.type = arrOfSubstitutes[i].type;
        substitute.uid = arrOfSubstitutes[i].uid;

        selectedSubstitutes.push(substitute);
    }
    var soaInput = {};
    soaInput.inputData = {};
    soaInput.inputData.element = {};
    soaInput.inputData.element.uid = selectedObject.uid;
    soaInput.inputData.element.type = selectedObject.type;
    soaInput.inputData.substitutesToBeRemoved = selectedSubstitutes;
    _soaSvc.postUnchecked("Internal-ActiveWorkspaceBom-2018-05-OccurrenceManagement", "removeSubstitutes",
        soaInput).then(function (response) {

            if (response.plain) {
                /* var eventData = {};
                eventData.refreshLocationFlag = false;
                eventData.relations = "";
                eventData.relatedModified = [];
                eventData.relatedModified[ 0 ] = selectedObject;
                eventBus.publish( "cdm.relatedModified", eventData ); */
                eventBus.publish("variantMatrix.saveCompleted", response);
            }

            if (response.partialErrors) {
                var saveErr = response.ServiceData.partialErrors[0].errorValues[0];
                eventBus.publish("VariantMatrix.SaveError", saveErr);
                eventBus.publish("variantMatrix.saveCompleted", response);
            }
        });
};

let getMessageString = function (messages, msgObj) {
    _.forEach(messages, function (object) {
        if (msgObj.msg.length > 0) {
            msgObj.msg += '<BR/>';
        }
        msgObj.msg += object.message;
        msgObj.level = _.max([msgObj.level, object.level]);
    });
};

export let processPartialErrors = function (serviceData) {
    var msgObj = {
        msg: '',
        level: 0
    };
    if (serviceData.partialErrors) {
        _.forEach(serviceData.partialErrors, function (partialError) {
            getMessageString(partialError.errorValues, msgObj);
        });
    }

    return msgObj.msg;
};

export let showExpandAll = function () {
    var datasource = prepareDS.getDataSource();
    var plData = datasource.getPLData();
    var plDataLengh = plData.length;
    for (var ix = 0; ix < plDataLengh; ix++) {
        var childVMO = plData[ix];
        if (childVMO.props.vm3_substitute_list.dbValues.length > 0 && (childVMO.type === "Awb0DesignElement" || childVMO.type === "Awb0PartElement")) {
            // console.log("data"+ix)
            if (childVMO.isExpanded === undefined || childVMO.isExpanded === 0) {
                showChildOccurencessub(childVMO);
            }
        }
    }
}

/**
 * performSearchViewModel5 SOA will be called for substitutes and substitute groups for a given ViewModelObject (VMO).
 * If no model objects are found, it calls the getDeclarativeStyleSheets SOA to support all the versions
 *
 * @param {Object} vmo - The ViewModelObject for which to perform the search.
 * @returns {Promise} A promise that resolves to the service response.
 * @author: Rohan Patil
 */
export let showChildOccurencessub = function (vmo) {
    let soaInput = {
        columnConfigInput: {
            clientName: 'AWClient',
            clientScopeURI: ""
        },
        inflateProperties: true,
        searchInput: {
            maxToLoad: 50,
            maxToReturn: 50,
            providerName: 'Awb0SubstitutesProvider',
            searchFilterMap6: {},
            searchCriteria: {
                selectedElement: vmo.uid,
                usecase: 'ShowAllSubstitutesAndSubstituteGroups'
            },
            searchFilterFieldSortType: 'Alphabetical',
            searchSortCriteria: []
        }
    };

    var promise = _soaSvc.postUnchecked('Internal-AWS2-2023-06-Finder', 'performSearchViewModel5', soaInput);

    // Lock CVS until SOA call finishes or fails
    var unlock = _tcCommandVisibilityService.addLock();
    promise.then(unlock);
    promise.catch(unlock);

    return promise.then(function (response) {
        // Report any partial errors to console
        if (response.ServiceData && response.ServiceData.partialErrors) {
            var err = _soaSvc.createError(response.ServiceData);
            logger.error(err.stack);
        }

        var serviceData = response.ServiceData;
        var modelObjects = serviceData.modelObjects;
        var subsVMOlist = [];
        subsVMOlist.push(vmo);

        if (modelObjects && Object.keys(modelObjects).length > 0) {
            for (var ix = 0; ix < serviceData.plain.length; ix++) {
                var modelObj = modelObjects[serviceData.plain[ix]];
                var substituteVMO = _vmoSVC.createViewModelObject(modelObj.uid, null);
                _vmoSVC.updateVMOProperties(substituteVMO);
                substituteVMO.typeIconURL = iconSvc.getTypeIconFileUrl("typeVMSubstitute48.svg");
                substituteVMO.anchorObjUID = vmo.uid;
                substituteVMO.displayName = substituteVMO.cellHeader1;
                subsVMOlist.push(substituteVMO);
            }

            if (subsVMOlist.length > 1) {
                vmo.isExpanded = subsVMOlist.length - 1;
                //eventBus.publish("variantMatrix.showSubstitute", subsVMOlist);
                prepareDS.showSubstituteOnPLTable(subsVMOlist);
            }
        } else {
            // Call getDeclarativeStyleSheets if modelObjects is empty
            getDeclarativeStyleSheets(vmo);
        }

        return response;
    });
};

/**
 * Retrieves and processes declarative style sheets for a given ViewModelObject (VMO).
 *
 * @param {Object} vmo - The ViewModelObject for which to get declarative style sheets.
 * @returns {Promise} A promise that resolves to the service response.
 * @author: Rohan Patil
 */


export let getDeclarativeStyleSheets = function (vmo) {
    var inputData = _prepareSOAInput("SUMMARY", "tc_xrt_Overview", vmo, null);

    // Register XRT policy based on type
    var policy = _xrtObjectPropertyPolicy;
    var actionPolicyId = _propertyPolicySvc.register(policy, "aw_xrt_Policy");

    // Call 'getDeclarativeStyleSheet' to get DUI definition
    // The SOA response may return partial error, but will still contain
    // view and viewModels which must be rendered.
    // So use 'postUnchecked' (instead of 'post') and report the error in console.
    var promise = _soaSvc.postUnchecked("Internal-AWS2-2016-12-DataManagement", "getDeclarativeStyleSheets", inputData);

    //Lock CVS until SOA call finishes or fails
    var unlock = _tcCommandVisibilityService.addLock();
    promise.then(unlock);
    promise.catch(unlock);

    return promise.then(function(response) {
        if (actionPolicyId) {
            _propertyPolicySvc.unregister(actionPolicyId);
        }

        // Report any partial errors to console
        if (response.ServiceData && response.ServiceData.partialErrors) {
            var err = _soaSvc.createError(response.ServiceData);
            logger.error(err.stack);
        }

        var serviceData = response.ServiceData;
        var modelObjects = serviceData.modelObjects;
        var subsVMOlist = [];
        subsVMOlist.push(vmo);
        for (var ix = 0; ix < serviceData.plain.length; ix++) {
            var modelObj = modelObjects[serviceData.plain[ix]];
            if (!_.isUndefined(modelObj.props.awp0RefPropertyName)) {
                var refName = modelObj.props.awp0RefPropertyName.dbValues[0];
                if (refName === "Awb0SubstitutesProvider") {
                    var subslength = modelObj.props.awp0Secondary.dbValues.length;
                    for (var iy = 0; iy < subslength; iy++) {
                        var subsUid = modelObj.props.awp0Secondary.dbValues[iy];
                        var substituteVMO = _vmoSVC.createViewModelObject(subsUid, null);
                        _vmoSVC.updateVMOProperties(substituteVMO);
                        substituteVMO.typeIconURL = iconSvc.getTypeIconFileUrl("typeVMSubstitute48.svg");
                        substituteVMO.anchorObjUID = vmo.uid;
                        substituteVMO.displayName = substituteVMO.cellHeader1;
                        substituteVMO.isSubstitute = true;
                        subsVMOlist.push(substituteVMO);
                    }
                }
            }
        }

        if (subsVMOlist.length > 1) {
            vmo.isExpanded = subsVMOlist.length - 1;
            //eventBus.publish("variantMatrix.showSubstitute", subsVMOlist);
            prepareDS.showSubstituteOnPLTable(subsVMOlist);
        }

        return response;
    });
};

let _prepareSOAInput = function(type, targetPage, vmo, objectType) {
    var clientContexts = {};
    if (_appCtxSvc.getCtx('locationContext')) {
        clientContexts = {
            'ActiveWorkspace:Location': _appCtxSvc.getCtx('locationContext.ActiveWorkspace:Location'),
            'ActiveWorkspace:SubLocation': _appCtxSvc.getCtx('locationContext.ActiveWorkspace:SubLocation')
        };
    }

    // Add the XRT context
    var xrtContextString = 'ActiveWorkspace:xrtContext';
    var xrtCtxt = JSON.stringify(_appCtxSvc.getCtx(xrtContextString));
    if (xrtCtxt && _.isString(xrtCtxt)) {
        clientContexts[xrtContextString] = xrtCtxt;
    }

    // Append operation specific contexts
    if (type === 'SAVEAS' || type === 'REVISE') {
        var saveAsReviseCtxt = _appCtxSvc.getCtx('SaveAsReviseWorkSpace');
        if (saveAsReviseCtxt) {
            Object.keys(saveAsReviseCtxt).forEach(function(key) {
                var val = saveAsReviseCtxt[key];
                if (_.isString(val)) {
                    var xrtContextKey = xrtContextString + ':' + key;
                    clientContexts[xrtContextKey] = val;
                }
            });
        }
    }

    var inputData = {
        processEntireXRT: false,
        input: [{
            targetPage: "tc_xrt_Overview",
            businessObject: vmo,
            clientContext: clientContexts,
            businessObjectType: "",
            styleSheetLastModDate: "",
            styleSheetType: "SUMMARY"
        }]
    };

    if (vmo) {
        inputData.input[0].businessObjectType = vmo.modelType.name;
    } else if (objectType) {
        inputData.input[0].businessObjectType = objectType;
    } else {
        logger.error("Failed to prepare SOA input for getDeclarativeStyleSheets");
        return;
    }
    return inputData;
};

export let hideChildOccurencessub = function(vmo) {
    var subsVMOlist = [];
    subsVMOlist.push(vmo);
    prepareDS.showSubstituteOnPLTable(subsVMOlist);

};

export default exports = {
    processAddSubstitutesInput,
    removeSubstitute,
    addSubstitute,
    removeSubstitutes,
    processPartialErrors,
    showExpandAll,
    showChildOccurencessub,
    hideChildOccurencessub,
    getDeclarativeStyleSheets
};