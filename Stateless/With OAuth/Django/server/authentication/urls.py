from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    path('signup/', views.SignupView.as_view(), name='signup'),
    path('signin/', views.signin_view, name='signin'),
    path('logout/', views.logout_view, name='logout'),
    path('verify/', views.verify_token, name='verify'),
    path('refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    
    # OAuth
    path('google/', views.google_login, name='google_login'),
    path('google/callback/', views.google_callback, name='google_callback'),
    path('github/', views.github_login, name='github_login'),
    path('github/callback/', views.github_callback, name='github_callback'),
]