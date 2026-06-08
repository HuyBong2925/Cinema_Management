function get_hostname(url) {
	if (!url) return undefined;
	if (url.indexOf("://") > -1) {
		url = url.split("/")[2];
	}
	return url.match(/:/g) ? url.slice(0, url.indexOf(":")) : url;
}

console.log(get_hostname("localhost:9000"));
console.log(get_hostname("http://localhost:5173"));
console.log(get_hostname("127.0.0.1:9000"));
console.log(get_hostname("http://127.0.0.1:5173"));
