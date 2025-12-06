export default function getParents(el, selector, filter) {
    // If no selector is provided, bubble until <html>
    let parentSelector = (selector === undefined)
        ? document.documentElement
        : document.querySelector(selector);

    if (!parentSelector) parentSelector = document.documentElement; // fallback

    const parents = [];
    let pNode = el?.parentNode;

    while (pNode && pNode !== parentSelector) {
        const element = pNode;

        if (!filter) {
            parents.push(element);
        } else {
            if (element.classList && element.classList.contains(filter)) {
                parents.push(element);
            }
        }

        pNode = element.parentNode;
    }

    return parents;
}
