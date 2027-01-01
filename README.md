binmark website
===============

The source code for the [binmark website], an online tool for creating binary files
from readable hex. Everything runs in the browser, so what you type isn't uploaded.

_binmark_ is a markup language for describing binary files. The website uses the
[binmark JavaScript library], which is in the `main` branch of this repository.


Development
-----------

You will need [Node.js] installed. To run the website on your own computer:

    npm install
    npm start

Then open <http://localhost:1234/>. The page updates when you change a file in `src`.

To check the style of the JavaScript:

    npx standard


Building
--------

To create the files for a web server, in the `output` directory:

    npm run build

If the website won't be at the top level of a domain, add the path to it:

    npm run build -- --public-url /path/to/binmark/


License
-------

Licensed under the terms of the [MIT license](LICENSE.md).


[binmark website]: https://www.aelius.com/njh/binmark/
[binmark JavaScript library]: https://github.com/njh/binmark-js
[Node.js]: https://nodejs.org/
