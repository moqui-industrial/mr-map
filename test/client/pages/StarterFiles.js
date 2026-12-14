const loadAsset = window.fetch.bind(window);
window.requests = [];
window.fetch = path => {
    window.requests.push(path);
    if (!["/shell/start/florence.json","/shell/start/utah-walk.json","/shell/start/missouri-walk.json"].includes(path)) throw Error("External request on startup");
    return loadAsset("/files/component/mr-map/android/offline/"+path.split("/").pop());
};
