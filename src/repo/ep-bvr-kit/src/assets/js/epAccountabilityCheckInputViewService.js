// Copyright (c) 2024 Siemens
import preferenceService from 'soa/preferenceService';
import appCtxSvc from 'js/appCtxService';
import mfeSyncUtils from 'js/mfeSyncUtils';
import awPromiseService from 'js/awPromiseService';
import soaService from 'soa/kernel/soaService';
import localeService from 'js/localeService';
import mfgNotificationUtils from 'js/mfgNotificationUtils';
import dataMgmtService from 'soa/dataManagementService';
import eventBus from 'js/eventBus';
import epToggleService from 'js/epToggleService';
import epLoadInputHelper from 'js/epLoadInputHelper';
import epLoadService from 'js/epLoadService';

/**
 * @module js/epAccountabilityCheckInputViewService
 */
const exports = {};
/**
 * Create a dropdown List
 * @param {Object} dataProvider dataProvider
 * @return {Object} an object of Time Unit List
 * @param {String} defaultPreference default preference values
 * @param {String} userDefinedPreference user defined preference values
 */

export let getValuesFromPreferences = async ( defaultPreference, description, userDefinedPreference ) => {
    let preferencesList = [];
    const descrptionLocaleText = localeService.getLoadedText( 'epAccountabilityCheckInputMessages' );
    let defautPrefObj = {
        description: descrptionLocaleText.defaultPreferenceDescription,
        staticDisplayValue: descrptionLocaleText.defaultPreferenceDisplayName,
        selected: false,
        prefValue: defaultPreference
    };
    preferencesList.push( defautPrefObj );

    return preferenceService.getStringValues( userDefinedPreference ).then( async ( res ) => {
        if( res ) {
            if( res[ 0 ] !== null ) {
                // To return an array which has values sorted after colon
                let responseObj = res.sort( ( a, b ) => {
                    const valueA = a.split( ":" )[ 1 ].toLowerCase();
                    const valueB = b.split( ":" )[ 1 ].toLowerCase();
                    return valueA.localeCompare( valueB );
                } );

                let pref_description = [];
                let allPreferences = res.map( ( ele ) => {
                    if( ele.includes( ':' ) ) {
                        return ele.split( ":" )[ 0 ];
                    }
                } );
                const getPreferencesProperties = await epLoadInputHelper.getLoadTypeInputs(['getProperties'], allPreferences, ['current_desc']);
                let responseData = await epLoadService.loadObject(getPreferencesProperties, false);

                for( const key in responseData.ServiceData.modelObjects ) {
                    if( responseData.ServiceData.modelObjects.hasOwnProperty( key ) && responseData.ServiceData.modelObjects[ key ].props.current_desc ) {
                        pref_description.push( responseData.ServiceData.modelObjects[ key ].props.current_desc.dbValues );
                    }
                }

                for( let element in responseObj ) {
                    preferencesList.push( {
                        description: (pref_description[ element ].toString() !== "") ? pref_description[ element ].toString() : responseObj[ element ].split( ':' )[ 1 ],
                        staticDisplayValue: responseObj[ element ].split( ':' )[ 1 ],
                        selected: false,
                        prefValue: responseObj[ element ],
                        defaultPreferenceDisplayName: responseObj[ element ].split( ':' )[ 1 ]
                    });
                }
            return preferencesList;
            }
            else {
                return preferencesList;
            }
        }
        else {
            return preferencesList;
        }
    });
};

/**
 * Change Selection in compare-dropdown
 * @param {Object} newSelectedPreferenceDetails Changed preference
 * @return {Object} List of Service Requirements
 */

export async function dataSetSelectionChange( newSelectedPreferenceDetails ){
    const selectedPreference = {
        preferenceName: '',
        description: '',
        defaultPreferenceDisplayName: ''
    };
    const toggleValue = epToggleService.getGlobalAssignmentIndicationToggleValue();
    if( !toggleValue  ) {
        selectedPreference.preferenceName = newSelectedPreferenceDetails.prefValueWithUid;
        selectedPreference.defaultPreferenceDisplayName = (newSelectedPreferenceDetails.prefValueWithUid === "Mbm0EbomMbomAlignDefaultACFavoriteDS") ? "Easy Plan Default" : newSelectedPreferenceDetails.prefValueWithUid.split( ':' )[ 1 ];
        selectedPreference.description = newSelectedPreferenceDetails.description;
        sessionStorage.setItem( newSelectedPreferenceDetails.key, JSON.stringify( selectedPreference ) );
        return selectedPreference;
    }
    else{
      const selectedPreference =  await showRefreshCancelNotificationMsgAccChk( newSelectedPreferenceDetails );
      if(selectedPreference) {
        return selectedPreference;
      }
    }
}

/**
 * Change Selection refresh/cancel button warning message in compare-dropdown
 * @param {Object} newSelectedPreferenceDetails Changed preference
 * @return {Object} warning message with refresh/cancel button
 */
async function showRefreshCancelNotificationMsgAccChk( newSelectedPreferenceDetails ) {
    let datasetVal = JSON.parse(sessionStorage.getItem(newSelectedPreferenceDetails.key));
    const localTextBundle = localeService.getLoadedText( 'epAccountabilityCheckInputMessages' );
    const selectedPreference = {
        preferenceName: '',
        description: '',
        defaultPreferenceDisplayName: ''
    };
    if(datasetVal.preferenceName === newSelectedPreferenceDetails.prefValueWithUid)
        {
            return;
        }
    else {
       return mfgNotificationUtils.displayConfirmationMessage( localTextBundle.refreshNotificationMsg, localTextBundle.refreshButton, localTextBundle.cancelButton ).then( () => {
        selectedPreference.preferenceName = newSelectedPreferenceDetails.prefValueWithUid;
        selectedPreference.description = newSelectedPreferenceDetails.description;
        selectedPreference.defaultPreferenceDisplayName = newSelectedPreferenceDetails.prefValueWithUid.includes( ':' ) ? newSelectedPreferenceDetails.prefValueWithUid.split( ':' )[ 1 ] : localTextBundle.defaultPreferenceDisplayName;
        sessionStorage.setItem( newSelectedPreferenceDetails.key, JSON.stringify( selectedPreference ) );
        eventBus.publish( 'ep.explicitToggleOffAndOnAssignmentOrAllocationIndicationEvent' );
        return selectedPreference;
    }, () => {
        const prevDatasetValuesObj = {
            prefValue: datasetVal.preferenceName,
            staticDisplayValue: datasetVal.preferenceName.includes( ':' ) ? datasetVal.preferenceName.split( ':' )[ 1 ] : localTextBundle.defaultPreferenceDisplayName,
            propertyDisplayName: datasetVal.preferenceName.includes( ':' ) ? datasetVal.preferenceName.split( ':' )[ 1 ] : localTextBundle.defaultPreferenceDisplayName,
            displayName: datasetVal.preferenceName.includes( ':' ) ? datasetVal.preferenceName.split( ':' )[ 1 ] : localTextBundle.defaultPreferenceDisplayName,
            selected: false
        };
        eventBus.publish( 'ep.clickOnCancelButtonOnRefreshPopup', prevDatasetValuesObj);
    } );
    }
}

/**
  * Change Selection in compare-dropdown
  * @param {Object} prefName preference name
  */
export let getValuesFromDefaultPreferences = async (prefName,description) => {
    const descrptionLocaleText = localeService.getLoadedText( 'epAccountabilityCheckInputMessages' );
    let defaultPrefValWithDescription = {
        preferenceName: '',
        description: '',
        defaultPreferenceDisplayName: descrptionLocaleText.defaultPreferenceDisplayName
    };
    defaultPrefValWithDescription.preferenceName = prefName;
    defaultPrefValWithDescription.description = descrptionLocaleText.defaultPreferenceDescription;
    if(defaultPrefValWithDescription.preferenceName !== 'Mbm0EbomMbomAlignDefaultACFavoriteDS')
    {
        return preferenceService.getStringValues(defaultPrefValWithDescription.preferenceName).then(async(values)=> {
            if ( values  ){
                defaultPrefValWithDescription.preferenceName = values[0];
                return defaultPrefValWithDescription;
            }
        });
    }
    else {
        return defaultPrefValWithDescription;
    }
};

/**
 * set default Selection in compare-dropdown
 * @param {Object} dataProvider data provider
 * @param {String} selectedDatasetKey selection key
 * @param {String} defaultPreference default preference
 */

export let setAccountabilityCheckSettingsDefaultValue = async ( selectedDatasetKey, defaultPreference, userDefinedPreference ) => {
    let selectedPreference = JSON.parse( sessionStorage.getItem( selectedDatasetKey ) );
    if(userDefinedPreference.length >1  && selectedPreference === null) {
        userDefinedPreference[1].preferenceName = userDefinedPreference[1].prefValue;
        sessionStorage.setItem( selectedDatasetKey, JSON.stringify ( userDefinedPreference[1] ));
        return userDefinedPreference[1];
    }
    else if(defaultPreference.preferenceName === "Mbm0EbomMbomAlignDefaultACFavoriteDS" && selectedPreference === null ){
        sessionStorage.setItem( selectedDatasetKey, JSON.stringify ( defaultPreference ));
        return defaultPreference;
    }
    else if(selectedPreference === null && defaultPreference.preferenceName !== "Mbm0EbomMbomAlignDefaultACFavoriteDS") {
        sessionStorage.setItem( selectedDatasetKey, JSON.stringify ( defaultPreference ));
       return defaultPreference;
    } else if(selectedPreference.preferenceName.includes(':')) {
        selectedPreference.preferenceName = selectedPreference.preferenceName.split(":")[1];
        return selectedPreference;
        }
      else {
        return defaultPreference;
    }

};

export default {
    getValuesFromPreferences,
    dataSetSelectionChange,
    setAccountabilityCheckSettingsDefaultValue,
    getValuesFromDefaultPreferences
};
