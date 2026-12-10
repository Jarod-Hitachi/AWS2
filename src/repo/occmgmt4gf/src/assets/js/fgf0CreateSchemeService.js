// Copyright (c) 2022 Siemens

/**
 * A service that populate properties for Partition Scheme creation.<br>
 *
 * @module js/fgf0CreateSchemeService
 */
import appCtxService from 'js/appCtxService';
import uwPropertyService from 'js/uwPropertyService';
import addObjectUtils from 'js/addObjectUtils';
import cdm from 'soa/kernel/clientDataModel';
import eventBus from 'js/eventBus';

var exports = {};

/**
 * Get input data for object creation.
 *
 * @param {Object} data the view model data object
 */
export let getPartitionSchemeCreateInput = function (data, creationType, editHandler, productContextInfo) {
    // Partition scheme can be created for 4G application model as well as Item Revision
    // The create input property name required for these two cases is different.
    // A custom property panel could not be used conditionally in XRT stylesheet
    // as the input to fetch the create stylesheet has no information about the
    // selected or opened element. Also, the properties provided in the custom panel
    // view model cannot be bound at runtime based on a condition
    // To support this, we are adding the property name conditionally in client.
    if (!data.objCreateInfo) {
        data.objCreateInfo = addObjectUtils.getObjCreateInfo({ dbValue: creationType.props.type_name.dbValues[0] }, editHandler);
    }
    let extensionVMProps = {};
    if (data.objCreateInfo) {
        var parentElement = appCtxService.ctx.selected;
        if (parentElement.props.awb0UnderlyingObject) {
            var underlyingObject = cdm.getObject(parentElement.props.awb0UnderlyingObject.dbValues[0]);
            if (underlyingObject.modelType.typeHierarchyArray.indexOf('Mdl0ApplicationModel') > -1) {
                extensionVMProps.mdl0model_object = uwPropertyService.createViewModelProperty('', '', 'STRING', productContextInfo.props.awb0Product.dbValues[0], '');
                extensionVMProps.mdl0model_object.propertyName = 'mdl0model_object';
                extensionVMProps.mdl0model_object.isAutoAssignable = true;
            } else {
                extensionVMProps.ptn0SourceObject = uwPropertyService.createViewModelProperty('', '', 'STRING', productContextInfo.props.awb0Product.dbValues[0], '');
                extensionVMProps.ptn0SourceObject.propertyName = 'ptn0SourceObject';
                extensionVMProps.ptn0SourceObject.isAutoAssignable = true;
            }
        }
    }
    data.createInputs = addObjectUtils.getCreateInput(data, extensionVMProps, creationType, editHandler);
};

export let registerEventForGetOccSOACompletion = function (occContext) {
    // publish event to update PWA and clear filter.
    var _onOccDataLoadedEvt = eventBus.subscribe('occDataLoadedEvent', function () {
        //After scheme is created and applied we want to trigger getVisibleCommands SOA call so that "Add Child Element" command visibility re-evaluated.
        var eventData = {
        };
        eventData.relatedModified = [];
        eventData.relatedModified[0] = occContext.topElement;
        eventBus.publish('cdm.relatedModified', eventData);

        eventBus.unsubscribe(_onOccDataLoadedEvt);
    }, 'OccurrenceManagementStateHandler');
};
export default exports = {
    getPartitionSchemeCreateInput,
    registerEventForGetOccSOACompletion
};
