// jsdom does not implement window.scrollTo, which the router calls after each
// render to reset the scroll: a no-op keeps its "Not implemented" out of the
// test output.
window.scrollTo = () => {}
