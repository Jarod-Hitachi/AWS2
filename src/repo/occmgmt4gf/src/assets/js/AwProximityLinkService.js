// Copyright (c) 2022 Siemens
/*eslint-disable jsx-a11y/click-events-have-key-events*/
/*eslint-disable jsx-a11y/no-static-element-interactions*/
/*eslint-disable jsx-a11y/anchor-is-valid*/

/**
 * This is a service file for spatial link
 *
 * @module js/AwProximityLinkService
 */
var exports = {};
let classLinkBorder = 'sw-aria-border';

export const awProximityLinkRenderFunction = ( props ) => {
    let { ...prop } = props;
    let { category } = prop;
    return (
        <a tabIndex={0} role='button' className={classLinkBorder}>{category.displayName}</a>
    );
};

export default exports = {
    awProximityLinkRenderFunction
};


