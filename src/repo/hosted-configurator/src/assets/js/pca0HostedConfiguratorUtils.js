// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Digital Industries Software.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * This module is an hosted-configurator Utility module. hosted-configurator Specific Javascript will be injected from here.
 *
 * @module js/pca0HostedConfiguratorUtils
 * @namespace pca0HostedConfiguratorUtils
 */

import appCtxSvc from 'js/appCtxService';
import awStateService from 'js/awStateService';
import configuratorUtils from 'js/configuratorUtils';
import eventBus from 'js/eventBus';
import pca0Constants from 'js/Pca0Constants';
import pca0ExpressionGridService from 'js/pca0ExpressionGridService';
import _ from 'lodash';

/**
 * Constant for reusable event name to save variant conditions in hosting app
 */
const _saveVariantConditionsInHostingAppEventName = 'Pca0HostedConfigurator.saveVariantConditions';

/**
 * @param {Object} selectedExpressionsJsonArray - selected expression json string array
 * @returns {Object} array of selected expressions Json objects.
 */
let _convertSelectedExpressionJsonStringToObject = function( selectedExpressionsJsonArray ) {
    //convert Json string array  to json objects array
    let selectedExpressions = configuratorUtils.convertSelectedExpressionJsonStringToObject( selectedExpressionsJsonArray );

    //Arrays of selectedExpressions JSON object and selected object uid
    let variantExpressions = [];

    //Iterate through the selectedExpressionsObject
    Object.keys( selectedExpressions ).forEach( ( key ) => {
        //Create JSON object of single selected expression
        let variantExpression = {
            applicationConfigExpression: selectedExpressions[ key ]
        };

        let variantExpressionString = JSON.stringify( variantExpression );

        //Add the elements
        variantExpressions.push( variantExpressionString );
    } );

    return variantExpressions;
};

/*
 *   Export APIs section starts
 */
let exports = {};

/**
 *Get the config Context and prepare tab model using params of hosting sublocation url .
 *@param {object} data - Viewmodel data
 * @returns {Object} configContext uid and tab models
 */
export let handleInitActions = ( data ) => {
    // get the params (configContext, hideViews, tab sequence) from awStateService which is sent from hosting app as url parameter
    let urlParams = awStateService.instance.params;
    let configCtx = {};
    let hideViews = {};
    let tabModels = [];
    //get the config context
    if( urlParams && urlParams.cfgCtx ) {
        configCtx = { uid: urlParams.cfgCtx };
    }
    if( urlParams && urlParams.hideViews ) {
        //Split hideViews param to get list of views to hide
        let viewsToHideArray = urlParams.hideViews.split( ',' );
        viewsToHideArray.forEach( element => {
            hideViews[ element ] = true;
        } );
    } else {
        hideViews = undefined;
    }

    //prepare tab models with given tab sequence
    if( !_.isUndefined( urlParams.tabSequence ) && !_.isEmpty( urlParams.tabSequence ) ) {
        let tabSequence = urlParams.tabSequence.split( ',' );
        tabSequence.forEach( element => {
            let name;
            let tabKey;
            let visibleWhen = 'true';
            if( element === 'Pca0VariantConditionAuthoringGrid' ) {
                name = data.i18n.variantConditions;
                tabKey = 'vcaPage';
            } else if( element === 'Pca0FullScreenConfiguration' ) {
                name = data.i18n.configuration;
                tabKey = 'vcvPage';
            }
            if( hideViews && hideViews[ element ] === true ) {
                visibleWhen = 'false';
            }
            //push tab sequence in tab models
            tabModels.push( {
                name: name,
                tabKey: tabKey,
                visibleWhen: visibleWhen
            } );
        } );
    } else {
        // prepare default tab models
        tabModels = [ {
            name:  data.i18n.variantConditions,
            tabKey: 'vcaPage',
            visibleWhen: hideViews && hideViews.Pca0VariantConditionAuthoringGrid === true ? 'false' : 'true'
        }, {
            name: data.i18n.configuration,
            tabKey: 'vcvPage',
            visibleWhen: hideViews && hideViews.Pca0FullScreenConfiguration === true ? 'false' : 'true'
        } ];
    }
    return { configCtx, tabModels };
};
/**
 * Sets the config perspective to view model object configPerspective.
 * we have used variantConfigurationView3 soa to get latest configPerspective until getProperties soa is enhanced to give latest configPerspective with input as configuratorContext
 * when getProperties soa will be enhanced make use of it instead variantConfigurationView3 soa
 * @param {Object} propertiesResponse - variantConfigurationView3 SOA response
 * @returns {Object} configPerspective with type and uid.
 */
export let getConfigPerspectiveFromResponse = ( propertiesResponse ) => {
    return {
        uid: propertiesResponse.configPerspective.uid,
        type: propertiesResponse.configPerspective.type
    };
};

/**
 * cache display formulae to display in variant formula editor
 *@param {Object} hostingAppSelections selected object (coloumn data) received from hosting app
 *@param {Object} configPerspectiveObj with type and uid.
 */
export let cacheDisplayFormula = function( hostingAppSelections, configPerspectiveObj ) {
    let configPerspectiveUid = configPerspectiveObj.uid;
    let displayFormulaMap = [];
    displayFormulaMap[ configPerspectiveUid ] = [];
    hostingAppSelections.forEach( ( element ) => {
        if( element.tcFormula !== '' ) {
            let displayFormula = '';
            let formula = element.tcFormula;
            displayFormula = element.variantFormula;
            displayFormulaMap[ configPerspectiveUid ][ formula ] = displayFormula;
        }
    } );
    //Cache the display FormulaMap
    appCtxSvc.updatePartialCtx( pca0Constants.VCA_CONTEXT + '.formulaEditorProps.cachedDisplayFormulaMap', displayFormulaMap );
};

/**
 * updates the selection data received from hosting app.
 * Initially the encodeGrid (grid expression) for each element is set to the default expression.
 * gridExpression for element is updated after the convertVariantExpressions (tcFormula to json grid) SOA call.
 * @param {Array} hostingAppSelections array of hosting app selected objects (selected columns data).
 * @returns {Object} updated hostingAppSelections, selected objects uids array having tcFormula (Internal formula),
 * array of tcFormulae for input to the convertVariantExpressions SOA.
 */
export let handleHostingAppSelectionChange = function( hostingAppSelections ) {
    // Array of variant formulae for convertVariantExpressions input
    let variantFormulae = [];
    // Array of selected object uids having the tcFormula.
    // Only the selected object uids with tcFormula are passed to the SOA. This array used to map the grid expression with selected object.
    let selectedObjectsUidsWithFormula = [];

    hostingAppSelections.forEach( ( element ) => {
        //Update the selected expression for each element.
        //Initially the selected expression is set to default expression for each selected object.
        element.gridExpression = {
            [ element.uid ]: [ {} ]
        };

        //If element has tcFormula, add it in respective array.
        if( element.tcFormula !== '' ) {
            variantFormulae.push( element.tcFormula );
            selectedObjectsUidsWithFormula.push( element.uid );
        }
    } );

    return {
        variantFormulae: variantFormulae,
        hostingAppSelections: hostingAppSelections,
        selectedObjectsUidsWithFormula: selectedObjectsUidsWithFormula
    };
};

/**
 * sends the updated selected object information to the hosting app.
 * method invoked after the convertVariantExpressions (grid to formula) SOA call.
 * @param {Object} soaResponse - convertVariantExpressions (grid to formula )SOA response
 * @param {Array} hostingAppSelections array of hosting app selected objects (selected columns data).
 * @param {Object} configPerspectiveObj with type and uid.
 * @param {Array} affectedObjUids array of affected object uids for save action on PCA grid.
 * @returns {Array} updated hosting app selection object array.
 */
export let sendVariantFormulae = function( soaResponse, hostingAppSelections, configPerspectiveObj, affectedObjUids ) {
    //Get the array outputVariantExpressions and displayFormulae from the SOA response
    let outputVariantExpressions = soaResponse.outputVariantExpressions;
    let displayFormulae = soaResponse.displayFormulae;
    // send only uid , display formula and tc formula to hosting app
    let eventData = [];
    affectedObjUids.forEach( ( affectedObjUid, index ) => {
        let affectedObjOngrid = hostingAppSelections.find( ( { uid } ) => uid === affectedObjUid );
        if( affectedObjOngrid ) {
            //save is happening without change in hosting app selections or after leave confirmation on VCA tab and affected obj is available in new hosting app selections
            affectedObjOngrid.variantFormula = displayFormulae[ index ];
            affectedObjOngrid.tcFormula = outputVariantExpressions[ index ];
            affectedObjOngrid.gridExpression[ affectedObjOngrid.uid ][ 0 ].formula = outputVariantExpressions[ index ];
            //create and push object of each element to send
            eventData.push( {
                uid: affectedObjOngrid.uid,
                variantFormula: affectedObjOngrid.variantFormula,
                tcFormula: affectedObjOngrid.tcFormula
            } );
        } else {
            // if save action is completing after leave confirmation on VCA tab and affected obj is not available in new hosting app selections
            eventData.push( {
                uid: affectedObjUid,
                variantFormula: displayFormulae[ index ],
                tcFormula: outputVariantExpressions[ index ]
            } );
        }
    } );

    //fire event to send formula to hosting app
    eventBus.publish( _saveVariantConditionsInHostingAppEventName, eventData );
    //cache display formulae after save using PCA grid to display in variant formula editor
    exports.cacheDisplayFormula( hostingAppSelections, configPerspectiveObj );
    return hostingAppSelections;
};

/**
 * Prepare input for the convertVariantExpressions(grid to formula) SOA
 * Update gridExpressions in hostingAppSelections object with the updated selections .
 * @param {Object} selectionMap -  selectionMap (businessObjectToSelectionMap).
 * @param {Array} hostingAppSelections array of hosting app selected objects (selected columns data).
 * @returns {Object}  Returns object containing soa input, updated hostingAppSelections object and affectedObjUids on grid .
 */
export let prepareSoaInputToConvertVariantExpressions = function( selectionMap, hostingAppSelections ) {
    // Remove now selections with 0 selection state.
    pca0ExpressionGridService.removeZeroSelections( selectionMap );
    let selectedExpressionGrid = pca0ExpressionGridService.getPCAGridFromSelectionMap( selectionMap );

    //update gridExpressions in hostingAppSelections as per PCA grid selections
    hostingAppSelections.forEach( ( element ) => {
        let selectedObjectUid = element.uid;
        let selectedExpressionGridUids = Object.keys( selectedExpressionGrid );
        selectedExpressionGridUids.forEach( ( selectedExpressionGridUid ) => {
            if( selectedExpressionGridUid === selectedObjectUid ) {
                element.gridExpression = {
                    [ element.uid ]: selectedExpressionGrid[ selectedObjectUid ]
                };
            }
        } );
    } );
    let affectedObjUids = Object.keys( selectedExpressionGrid );
    return {
        variantExpressions: _convertSelectedExpressionJsonStringToObject( configuratorUtils.convertSelectedExpressionJsonObjectToString( selectedExpressionGrid ) ),
        hostingAppSelections: hostingAppSelections,
        affectedObjUids: affectedObjUids
    };
};

/**
 * update the hostingAppSelection objects with the grid expressions returned by the SOA call convertVariantExpressions(formula to grid).
 * @param {Object} soaResponse convertVariantExpressions (tcFormula to jsonGrid) SOA call response.
 * @param {Array} hostingAppSelections array of hosting app selected objects (selected columns data).
 * @param {Object} selectedObjectsUidsWithFormula selected objects uids array having the tcFormula (Internal formula).
 * @returns {Object} updated hosting app selection object array.
 */
export let postProcessConvertVariantFormulaeToGridExpressions = function( soaResponse, hostingAppSelections, selectedObjectsUidsWithFormula ) {
    //Soa response undefined indicates no convertVariantExpressions SOA call is made and hosting app selections don't have tcFormula.
    if( !_.isUndefined( soaResponse ) ) {
        //Get the expression grids from SOA response
        let outputVariantExpressions = soaResponse.outputVariantExpressions;
        // Iterate over uids and set the grid expressions against corresponding hosting app selected object.
        selectedObjectsUidsWithFormula.forEach( ( selObjectUid, index ) => {
            let variantExpressionObject = JSON.parse( outputVariantExpressions[ index ] );
            // Get index of uid from hostingAppSelections array
            const position = hostingAppSelections.findIndex( element => element.uid === selObjectUid );
            //set the display formula to the element
            let variantFormula = soaResponse.displayFormulae[ index ];
            hostingAppSelections[ position ].variantFormula = variantFormula;
            //Create the selected expression grid
            let selectedExpression = {
                [ hostingAppSelections[ position ].uid ]: variantExpressionObject.applicationConfigExpression
            };

            //set the grid expression to the element
            hostingAppSelections[ position ].gridExpression = selectedExpression;
        } );
        hostingAppSelections.forEach( ( element ) => {
            element.gridExpression[ element.uid ][ 0 ].formula = element.tcFormula;
        } );
    }
    return hostingAppSelections;
};

/**
 * update the hostingAppSelection object gridExpression with the expressionGrid and display formula received from soaResponse convertVariantExpressions(formula to grid) SOA.
 * sends the updated selected object information to the hosting app.
 * @param {Object} soaResponse - SOA response of convertVariantExpressions(formula to grid) SOA received after save in formula editor.
 * @param {string} affectedObjectUid - uid of affected object on PCA grid for the formula editor.
 * @param {Array} hostingAppSelections array of hosting app selected objects ( columns data on PCA grid ).
 *@param {Object} configPerspectiveObj with type and uid.
 * @returns {Array} updated hosting app selection object array.
 */
export let sendFormulasAndUpdateExpressionGrid = function( soaResponse, affectedObjectUid, hostingAppSelections, configPerspectiveObj ) {
    const position = hostingAppSelections.findIndex( element => element.uid === affectedObjectUid );
    let affectedObjectUidMap = [];
    affectedObjectUidMap.push( affectedObjectUid );
    let affectedObjOngrid = hostingAppSelections.find( ( { uid } ) => uid === affectedObjectUid );
    let eventData = [];
    if( affectedObjOngrid ) {
        //update display formula in hostingAppSelections
        hostingAppSelections[ position ].variantFormula = soaResponse.displayFormulae[ 0 ];
        // update hostingAppSelections with grid expression for the affected object on PCA grid
        exports.postProcessConvertVariantFormulaeToGridExpressions( soaResponse, hostingAppSelections, affectedObjectUidMap );
        //update tc formula(internal formula) in hostingAppSelections which is edited using formula editor for affected object on PCA grid
        if( hostingAppSelections[ position ].gridExpression[ affectedObjectUid ][ 0 ].configExpressionSet.length > 0 ) {
            //formula edited is not empty
            hostingAppSelections[ position ].tcFormula = hostingAppSelections[ position ].gridExpression[ affectedObjectUid ][ 0 ].configExpressionSet[ 0 ].configExpressionSections[ 0 ].formula;
            hostingAppSelections[ position ].gridExpression[ affectedObjectUid ][ 0 ].formula = hostingAppSelections[ position ].tcFormula;
        } else {
            //formula edited is empty
            hostingAppSelections[ position ].tcFormula = '';
            hostingAppSelections[ position ].gridExpression = {
                [ affectedObjectUid ]: [ {} ]
            };
        }
        // send only uid , display formula and tc formula of affected object to hosting app
        eventData.push( {
            uid: affectedObjectUid,
            tcFormula: hostingAppSelections[ position ].tcFormula,
            variantFormula: hostingAppSelections[ position ].variantFormula
        } );
        //cache display formulae in hostingAppSelections to display in variant formula editor
        exports.cacheDisplayFormula( hostingAppSelections, configPerspectiveObj );
    } else {
        // if save action is completing after leave confirmation on VCA tab
        let outputVariantExpressions = JSON.parse( soaResponse.outputVariantExpressions[ 0 ] ).applicationConfigExpression[ 0 ];
        let tcFormula = '';
        let variantFormula = '';
        if( outputVariantExpressions.configExpressionSet.length > 0 ) {
            //formula edited is not empty
            tcFormula = outputVariantExpressions.configExpressionSet[ 0 ].configExpressionSections[ 0 ].formula;
            variantFormula = soaResponse.displayFormulae[ 0 ];
        }
        // send only uid , display formula and tc formula of affected object to hosting app
        eventData.push( {
            uid: affectedObjectUid,
            tcFormula: tcFormula,
            variantFormula: variantFormula
        } );
    }

    //fire event to send formula to hosting app
    eventBus.publish( _saveVariantConditionsInHostingAppEventName, eventData );
    return hostingAppSelections;
};

/**
 * Change the active tab to variant conditions if not, when selection from hosting app is sent.
 * @param {Object} data - VM Object
 * @param {String} tabKey - selected tabKey "vcaPage"
 * @returns {Object} selected tab as {tabKey : vcaPage"}.
 */
export let changeTabToVcaPage = ( data, tabKey ) => {
    const { tabModels } = data;
    const selectedTabModel = tabModels.find( tab => tab.tabKey === tabKey );
    eventBus.publish( 'awTab.setSelected', selectedTabModel );
    return selectedTabModel;
};

export default exports = {
    handleInitActions,
    getConfigPerspectiveFromResponse,
    cacheDisplayFormula,
    handleHostingAppSelectionChange,
    sendVariantFormulae,
    prepareSoaInputToConvertVariantExpressions,
    postProcessConvertVariantFormulaeToGridExpressions,
    sendFormulasAndUpdateExpressionGrid,
    changeTabToVcaPage
};
