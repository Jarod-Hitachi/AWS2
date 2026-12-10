/* eslint-disable class-methods-use-this */

// Copyright (c) 2023 Siemens

/**
 * CbaOccVisibilityProvider
 *
 * Responsible for providing occ visibility and toggle visibility by calling functions registered structure viewer for Summary Lines.

 * @module js/cbaOccVisibilityProvider
 */

import GenericOccVisibilityProvider from 'js/viewer/genericOccVisibilityProvider';
import cbaQuantityManagedService from 'js/cbaQuantityManagedService';

const CSID_CHAIN = 'CSID_CHAIN';

export default class CbaOccVisibilityProvider extends GenericOccVisibilityProvider {
    // Construct an CbaOccVisibilityProvider
    constructor( ) {
        super();
        this.key = 'CbaOccVisibilityProvider';
    }

    condition( modelObject ) {
        return cbaQuantityManagedService.isQuantityManagedLine( modelObject );
    }

    toggleOccVisibility( modelObject, getOccVisibilityFunctionRegisteredByViz, toggleOccVisibilityFunctionRegisteredByViz ) {
        let csidChains = this.getCsidChain( modelObject );

        let isVisible = false;
        for ( let index = 0; index < csidChains.length; index++ ) {
            const csid = csidChains[index];
            let visibility = getOccVisibilityFunctionRegisteredByViz( csid, CSID_CHAIN );
            if( !visibility ) {
                isVisible = !visibility;
                break;
            }
        }

        if( csidChains.length > 0 ) {
            let csidObject = {
                csids : csidChains,
                isVisible: isVisible
            };
            toggleOccVisibilityFunctionRegisteredByViz( csidObject, CSID_CHAIN );
        }else{
            return null;
        }
        return true;
    }

    getOccVisibility( modelObject, getOccVisibilityFunctionRegisteredByViz, toggleOccVisibilityFunctionRegisteredByViz ) {
        let csidChains = this.getCsidChain( modelObject );
        for ( let index = 0; index < csidChains.length; index++ ) {
            const csid = csidChains[index];
            let isVisible = getOccVisibilityFunctionRegisteredByViz( csid, CSID_CHAIN );
            if( !isVisible ) {
                return false;
            }
        }
        if( csidChains.length === 0 ) {
            return null;
        }
        return true;
    }

    getCsidChain( modelObject ) {
        return cbaQuantityManagedService.isQuantityManagedLine( modelObject ) ? cbaQuantityManagedService.getExplodedCSIDs( modelObject ) : [];
    }
}

