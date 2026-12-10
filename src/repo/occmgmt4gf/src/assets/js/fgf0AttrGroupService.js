// Copyright (c) 2022 Siemens

/**
 * A service that manages the 4G specific Add/Paste/Remove Attribute Group use cases.<br>
 *
 * @module js/fgf0AttrGroupService
 */
import appCtxService from 'js/appCtxService';
import cdm from 'soa/kernel/clientDataModel';
import commandMapSvc from 'js/commandsMapService';
import messagingService from 'js/messagingService';
import soaSvc from 'soa/kernel/soaService';
import ClipboardService from 'js/clipboardService';
import soa_dataManagementService from 'soa/dataManagementService';
import localeSvc from 'js/localeService';
import eventBus from 'js/eventBus';

var exports = {};
var _createdObject = null;
var _agObjects = [];

/**
 * Utility method to populate deleteRelations SOA input
 */
var _getUnderlyingObject = function( object ) {
    var underlyingObj = null;
    if( commandMapSvc.isInstanceOf( 'Awb0Element', object.modelType ) ) {
        underlyingObj = cdm.getObject( object.props.awb0UnderlyingObject.dbValues[ 0 ] );
    } else {
        underlyingObj = object;
    }

    return underlyingObj;
};

/**
 * Method to extract MAG info from partial error
 */
var _extractMAGNameFromError = function( message ) {
    var ss = message.split( '"' );
    var mag = {};
    var typeName = ss[ 5 ];
    for( var i = 0; i < _agObjects.length; i++ ) {
        if( _agObjects[ i ].modelType.displayName === typeName ) {
            mag.dispName = _agObjects[ i ].props.object_string.dbValues[ 0 ];
            mag.modelName = ss[ 9 ];

            return mag;
        }
    }

    return mag;
};

/**
 * Method to refresh after create and add.
 */
var _refreshPWA = function( parentElement ) {
    var eventData = {
        relatedModified: [ parentElement ],
        refreshLocationFlag: true
    };
    eventBus.publish( 'cdm.relatedModified', eventData );
};

/**
 * Get the error message string from SOA response that will be displayed to user
 *
 * @param {Object} response - The SOA response object
 *
 * @return {Object} Error message string
 */
var getErrorMessage = function( response ) {
    var error = null;
    var messageToExpose = '';

    if( response.ServiceData.partialErrors ) {
        error = soaSvc.createError( response.ServiceData );

        // AW-63121: error handling concluded with UX
        // 1. AG was not pasted because it already exists.
        // 2. AG was not pasted because it is from CD2.
        // 3. AG was not pasted. + server_error
        var resource = 'Occmgmt4GFMessages';
        var localTextBundle = localeSvc.getLoadedText( resource );
        var pasteTargetAlreadyExists = localTextBundle.PasteTargetAlreadyExists;
        var pasteTargetFromDiffCD = localTextBundle.PasteTargetFromDiffCD;
        var generalErr = _createdObject ? localTextBundle.AddAttrGroupFailed :
            localTextBundle.PasteAttrGroupFailed;

        var errAGs = [];
        for( var i = 0; i < _agObjects.length; i++ ) {
            if( commandMapSvc.isInstanceOf( 'Mdl0AttributeGroup', _agObjects[ i ].modelType ) ) {
                errAGs.push( _agObjects[ i ] );
            }
        }

        var pErr = error.cause.partialErrors;
        var messageToExpose = '';
        var unknownErrInx = 0;
        for( var i = 0; i < pErr.length; i++ ) {
            switch ( pErr[ i ].errorValues[ 0 ].code ) {
                case 35010:
                    var ss = pErr[ i ].errorValues[ 0 ].message.split( '"' );
                    var tmpStr = pasteTargetAlreadyExists;
                    messageToExpose += tmpStr.replace( '{0}', ss[ 5 ] ) + '<br/>';
                    break;
                case 278040:
                    var mag = _extractMAGNameFromError( pErr[ i ].errorValues[ 0 ].message );
                    var tmpStr = pasteTargetFromDiffCD;
                    tmpStr = tmpStr.replace( '{0}', mag.dispName );
                    tmpStr = tmpStr.replace( '{1}', mag.modelName );
                    messageToExpose += tmpStr + '<br/>';
                    break;
                default:
                    var tmpStr = generalErr;
                    messageToExpose += tmpStr.replace( '{0}',
                        errAGs[ unknownErrInx++ ].props.object_string.dbValues[ 0 ] ) +
                        '<br/>' + pErr[ i ].errorValues[ 0 ].message + '<br/>';
            }
        }
    }

    // extract MAG from error msg w/ error code and clipboard.
    return messageToExpose;
};

/**
 * Method to create mdl0ManagedAttrGroup between newly created attribute group and primary model element.
 */
var _createRelations = function( primaryObject, agObjs, parentElement ) {
    var input = [];
    _agObjects = agObjs;
    var relationType = 'Mdl0AttachAttrGroup';
    for( var i = 0; i < agObjs.length; i++ ) {
        var secondaryObject = agObjs[ i ];
        var jsoObj = {
            clientId: '',
            primaryObject: {
                uid: primaryObject.uid,
                type: primaryObject.type
            },
            relationType: relationType,
            secondaryObject: {
                uid: secondaryObject.uid,
                type: secondaryObject.type
            }
        };
        input.push( jsoObj );
    }

    var relInput = {
        input: input
    };

    var promise = soaSvc.postUnchecked( 'Core-2006-03-DataManagement', 'createRelations', relInput );
    if( promise ) {
        promise.then( function( response ) {
            //refresh event
            _refreshPWA( parentElement );

            // Parse the SOA data to content the correct user or resource pool data
            if( response ) {
                var message = getErrorMessage( response );

                if( message && message.length > 0 ) {
                    messagingService.showError( message );
                }
            }
        } );
    }
    return relInput;
};

/**
 * Method to populate model object and parent tile for add attribute group panel.
 */
export let populateDataForAddPanel = function( addPanelState ) {
    const newAddPanelState = { ...addPanelState };
    // Support add/paste MAG when selection is in MAG panel
    var parentElement = appCtxService.ctx.selected;
    if( commandMapSvc.isInstanceOf( 'Mdl0ManagedAttrGroup', appCtxService.ctx.selected.modelType ) ||
        commandMapSvc.isInstanceOf( 'Mdl0AttributeGroup', appCtxService.ctx.selected.modelType ) ) {
        // Get Parent selection
        parentElement = appCtxService.ctx.pselected;
    }
    newAddPanelState.parentElement = parentElement;

    // Set model object for selected primary object
    // NOTE: retrieve mdl0model_object from persistent object which should be subtype of conditional elelment.
    if( commandMapSvc.isInstanceOf( 'Awb0Element', parentElement.modelType ) &&
        commandMapSvc.isInstanceOf( 'Mdl0ConditionalElement', cdm
            .getObject( parentElement.props.awb0UnderlyingObject.dbValues[ 0 ] ).modelType ) ) {
        var underlyingObj = _getUnderlyingObject( parentElement );
        // call getProperties to retrieve model_object instead of adding to property policy to avoid performance
        return soa_dataManagementService.getProperties( [ underlyingObj.uid ], [ 'mdl0model_object' ] ).then( function() {
            newAddPanelState.attrGroupModelObject = underlyingObj.props.mdl0model_object.dbValues[ 0 ];
            return newAddPanelState;
        } );
    }

    newAddPanelState.attrGroupModelObject = parentElement.props.mdl0model_object.dbValues[ 0 ];
    return newAddPanelState;

};

/**
 * Method to add attribute group and associate with primary model element.
 */
export let AddAttrGroupOperation = function( createdObject  ) {
    // NOTE - code below to support cases of add/paste MAGs when selection is made in MAG panel.
    _createdObject = createdObject;
    var parentElement = appCtxService.ctx.selected;
    if( commandMapSvc.isInstanceOf( 'Mdl0ManagedAttrGroup', appCtxService.ctx.selected.modelType ) ||
        commandMapSvc.isInstanceOf( 'Mdl0AttributeGroup', appCtxService.ctx.selected.modelType ) ) {
        // Get Parent selection
        parentElement = appCtxService.ctx.pselected;
    }

    var agObjs = [];
    if( createdObject ) {
        agObjs[ 0 ] = createdObject;
    } else {
        var cbObjs = ClipboardService.instance.getContents();
        for( var i = 0; i < cbObjs.length; i++ ) {
            agObjs.push( _getUnderlyingObject( cbObjs[ i ] ) );
        }
    }

    if( agObjs.length > 0 && parentElement ) {
        var underlyingPrimaryObj = _getUnderlyingObject( parentElement );

        //Call createRelations SOA and refresh
        return _createRelations( underlyingPrimaryObj, agObjs, parentElement );
    }
};

/**
 * Method to populate deleteRelations SOA input
 */
export let getCutAttrGroupInput = function() {
    var parentElement = null;
    var primaryObject = null;

    //Get selected attribute groups
    var selectedAttrGroups = appCtxService.ctx.mselected;
    if( selectedAttrGroups && selectedAttrGroups.length > 0 ) {
        //Get Parent selection
        parentElement = appCtxService.ctx.pselected;
        primaryObject = _getUnderlyingObject( parentElement );

        //Build deleteRelations SOA input
        var input = [];
        for( var i = 0; i < selectedAttrGroups.length; i++ ) {
            var jsoObj = {
                clientId: '',
                primaryObject: primaryObject,
                relationType: 'Mdl0AttachAttrGroup',
                secondaryObject: selectedAttrGroups[ i ]
            };
            input.push( jsoObj );
        }

        //This is a cut operation, add attr groups to clipboard
        ClipboardService.instance.setContents( selectedAttrGroups );

        return input;
    }
};

export let initializeModelObjectProvider = function( data ) {
    return data.subPanelContext.addPanelState.attrGroupModelObject;
};

//NOSONAR
// Given error handling during create/paste AGs is pushed to client side, can't trim down to the threshold number of services.

export default exports = {
    populateDataForAddPanel,
    AddAttrGroupOperation,
    getCutAttrGroupInput,
    initializeModelObjectProvider
};
