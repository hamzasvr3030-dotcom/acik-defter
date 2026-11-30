package expo.modules.eco

import android.net.Uri
import android.os.Bundle
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Rota ve Nüsha'nın ekosistem kapılarına (content://<paket>.eco) erişim. */
class EcoModule : Module() {
  private val ctx get() = appContext.reactContext ?: throw IllegalStateException("bağlam yok")

  override fun definition() = ModuleDefinition {
    Name("Eco")

    Function("has") { auth: String -> ctx.packageManager.resolveContentProvider(auth, 0) != null }

    AsyncFunction("call") { auth: String, method: String, arg: String?, json: String? ->
      val extras = json?.let { Bundle().apply { putString("json", it) } }
      try {
        val b = ctx.contentResolver.call(Uri.parse("content://$auth"), method, arg, extras)
        val out = HashMap<String, String?>()
        b?.keySet()?.forEach { k -> @Suppress("DEPRECATION") out[k] = b.get(k)?.toString() }
        out
      } catch (e: Exception) {
        mapOf("error" to (e.message ?: e.toString()))
      }
    }
  }
}
