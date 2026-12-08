// SPDX-License-Identifier: Apache-2.0
import axios from "axios";
import { CSRF_COOKIE_NAME } from '@/allauth/lib/django'

// https://stackoverflow.com/questions/39254562/csrf-with-django-reactredux-using-axios
axios.defaults.xsrfCookieName = CSRF_COOKIE_NAME;
axios.defaults.xsrfHeaderName = "X-CSRFToken";
axios.defaults.withXSRFToken = true;
axios.defaults.withCredentials = true;

export default axios.create({
  // todo:
  baseURL: `${import.meta.env.VITE_VUE_APP_DJANGO_PATH}/`,
  // Axios selects JSON for objects and lets the browser set multipart boundaries for FormData.
  headers: {
    'Accept': 'application/json',
  }
});
