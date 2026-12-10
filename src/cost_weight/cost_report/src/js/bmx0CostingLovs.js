/**
 * @module js/bmx0CostingLovs
 */
/** Teamcenter LOV lookup with paging. */
import soa from 'soa/kernel/soaService';
import {INPUT_DEFINITIONS} from 'js/bmx0CostingFields';
function checked(response) {
    const data=response && (response.ServiceData || response.serviceData || response);
    if (!response || data && data.partialErrors && data.partialErrors.length) { throw new Error('Could not read the complete costing LOV.'); }
    return response;
}
async function read(form, propertyName) {
    let response=checked(await soa.post('Core-2013-05-LOV','getInitialLOVValues',{initialData:{propertyName,lovInput:{owningObject:{uid:form.uid,type:form.type},boName:form.type,operationName:'Edit'},filterData:{filterString:'',maxResults:100000,numberToReturn:500,sortPropertyName:'',order:1}}}));
    const column=response.behaviorData && response.behaviorData.columnNames && response.behaviorData.columnNames.lovValueProp;
    if (!column) { throw new Error('Missing LOV metadata for '+propertyName); }
    const values=new Set();
    for (let page=0;page<200;page++) {
        if (!Array.isArray(response.lovValues)) { throw new Error('Invalid LOV response for '+propertyName); }
        const before=values.size;
        for (const row of response.lovValues) {
            const raw=row.propInternalValues && row.propInternalValues[column];
            if (!Array.isArray(raw) || raw.length!==1 || typeof raw[0]!=='string') { throw new Error('Invalid LOV value for '+propertyName); }
            if(raw[0])values.add(raw[0]);
        }
        if (!response.moreValuesExist) { return [...values].sort(); }
        if (!response.lovData || values.size===before) { throw new Error('LOV paging did not complete.'); }
        // The next LOV request consumes the cursor returned by the previous page.
        // eslint-disable-next-line no-await-in-loop
        response=checked(await soa.post('Core-2013-05-LOV','getNextLOVValues',{lovData:response.lovData}));
    }
    throw new Error('LOV exceeds the supported paging limit.');
}
export async function readCostingLovs(form, requestedProperties) {
    const result={p99_Cost_Sum_up:['True','False']};
    // Read attached LOVs sequentially to bound server request load.
    // eslint-disable-next-line no-await-in-loop
    for (const field of INPUT_DEFINITIONS.filter(f=>f.lov && (requestedProperties === undefined || requestedProperties.includes(f.name)))) { result[field.name]=await read(form,field.name); }
    return result;
}
export default {readCostingLovs};
