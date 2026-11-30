## Subresource Integrity

If you are loading Highlight.js via CDN you may wish to use [Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity) to guarantee that you are using a legimitate build of the library.

To do this you simply need to add the `integrity` attribute for each JavaScript file you download via CDN. These digests are used by the browser to confirm the files downloaded have not been modified.

```html
<script
  src="//cdnjs.cloudflare.com/ajax/libs/highlight.js/11.12.0/highlight.min.js"
  integrity="sha384-KnPvYPx1poT554tHDV1nuYV9sOkh4cZPBvLZQlXgJmoRQZPdgQNwL50/xq9kynp9"></script>
<!-- including any other grammars you might need to load -->
<script
  src="//cdnjs.cloudflare.com/ajax/libs/highlight.js/11.12.0/languages/go.min.js"
  integrity="sha384-orYKHAs3chK3oDMQLy5ywrzoY8z9zvzfmNIjmVxKXioAUtwDhP+xf6THWYSI/43Y"></script>
```

The full list of digests for every file can be found below.

### Digests

```
sha384-amdMjFrQeV1IlGyVyYRGeUBxPp1NVz7WG5xs0heAwCiAZLj0ISxeJwiOTeom9RfS /es/languages/css.js
sha384-rLeEizUP6J+98gF7EZ4ngav3h+slU5SqCVDahqOoYBEdjzhWQ3g6XldnqR9BSlBR /es/languages/css.min.js
sha384-mxaIAuwA1l6te9LMbWwt9PNtaoRiwRk1/345TMC2UQtNTi1kjbhizCrSxaHAegHF /es/languages/javascript.js
sha384-r8C5XKdITWu1xHcHMIfmqgbWZTa0w/MPyAykL+WctwUoeTsEHBo5+jSSoHQ+qFy6 /es/languages/javascript.min.js
sha384-a7CJHRB29/7Hhj+fm2T+rVAfyTTsDBmFA7Jyb8gWyA/IX71UDkK0TBanG+K4T75i /es/languages/php.js
sha384-HmKbGhJX2Y98LBeAFLqI79rljxMw9FbDEbbWQfYo3vTeMjCLncFCwSrdgegOv9go /es/languages/php.min.js
sha384-QaxNZpHYAAzLzhLDx18qU4vEDgn+flgAbw801FFTpFd8ydBayxNUUdbfV0Ngi/kI /es/languages/php-template.js
sha384-R/QPLXCkbFr59NTgGW3+UOcdf5QG2KBRd1biV3ihxsd5AxSVl2VE//IUNhg35Kqh /es/languages/php-template.min.js
sha384-+G97Y66qjmfAEeNK5AYrOqbLn/hBNX41qhtyiVW7z3Zq/1llyjGJr3gHmNi+AVKN /languages/css.js
sha384-FvHR2wIZNmDX0TgSuoOhAZRl6R5yRi26wu2/MVXDm1ZFCGJUvotj2RrvVLGC4y88 /languages/css.min.js
sha384-5vRFHgNazcqNV/wYjVV73vv/mmcguTGfUhutWTMzUdixVclmxoe32uu3C1i5U+b3 /languages/javascript.js
sha384-luOC72UPK+5vw8AmdAZNVaFIY8IN7MayLzqcVcnUdCCVug/rAyhze5dpWklUZW8b /languages/javascript.min.js
sha384-KHE4nh2fKFHXTz70wPh2Q72wGbHIhBIXxhb0BhVPkWtlwAbUMFS3pSLw1c6P1THK /languages/php.js
sha384-67UUzIXiBnxtse2TXo+O7wMnXvIhxA+tqtSUpHiWsRJG3S7R+ORDGARRpw0xCcND /languages/php.min.js
sha384-27+7vrP/CrhVq/9tCEJ+rhJs0HBiL9xQhTLCsmPcg7xVW00wf0jykic8rjIToYjw /languages/php-template.js
sha384-CdaD7T+X1z3RvjQJYzg55PsdNz0THLyY/sYmQ4KWY72/WtoJL0+7ul7FFrMBq8Ru /languages/php-template.min.js
sha384-QJQYZ4RWXBb003FdiOnBckQZp9B83kQ+EsWHA6dbjU7LVKzm4yFFA9FTPuHICon0 /highlight.js
sha384-CsPib1fHx1wh2z6ONdfBryhrqVVoKC0usv1JKUHMNt8LL/30VLoyQlMphSVgJv5u /highlight.min.js
```

