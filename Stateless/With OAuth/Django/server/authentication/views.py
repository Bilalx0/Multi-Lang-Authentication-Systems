from django.urls import reverse
from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView
from django.contrib.auth import authenticate, get_user_model
from django.conf import settings
from django.shortcuts import redirect
import requests

from .serializers import SignupSerializer, SigninSerializer, UserSerializer

User = get_user_model()

class SignupView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = SignupSerializer
    permission_classes = [AllowAny]
    
    def create(self, request, *args, **kwargs):
        # Debug: Print incoming data
        print(f"DEBUG Signup - Request data: {request.data}")
        print(f"DEBUG Signup - Content-Type: {request.content_type}")
        
        serializer = self.get_serializer(data=request.data)
        
        if not serializer.is_valid():
            print(f"DEBUG Signup - Validation errors: {serializer.errors}")
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        user = serializer.save()
        
        # Generate tokens
        refresh = RefreshToken.for_user(user)
        
        return Response({
            'message': 'User created successfully',
            'user': {
                'id': user.id,
                'email': user.email,
                'username': user.username,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'avatar': user.avatar,
                'provider': user.provider,
            },
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        }, status=status.HTTP_201_CREATED)

@api_view(['POST'])
@permission_classes([AllowAny])
def signin_view(request):
    serializer = SigninSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    
    email = serializer.validated_data['email']
    password = serializer.validated_data['password']
    
    user = authenticate(email=email, password=password)
    
    if not user:
        return Response(
            {'message': 'Invalid credentials'},
            status=status.HTTP_401_UNAUTHORIZED
        )
    
    refresh = RefreshToken.for_user(user)
    
    return Response({
        'message': 'Signed in successfully',
        'user': UserSerializer(user).data,
        'access': str(refresh.access_token),
        'refresh': str(refresh),
    })

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    try:
        refresh_token = request.data.get('refresh')
        token = RefreshToken(refresh_token)
        token.blacklist()
        return Response({'message': 'Logged out successfully'})
    except Exception:
        return Response({'message': 'Invalid token'}, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def verify_token(request):
    return Response({
        'valid': True,
        'user': UserSerializer(request.user).data
    })

@api_view(['GET'])
@permission_classes([AllowAny])
def google_login(request):
    """Redirect to Google OAuth"""
    google_auth_url = 'https://accounts.google.com/o/oauth2/v2/auth'
    
    redirect_uri = request.build_absolute_uri(reverse('google_callback'))
    print(f"DEBUG: Redirect URI being sent: {redirect_uri}")  # ✅ Check this
    
    params = {
        'client_id': settings.SOCIAL_AUTH_GOOGLE_OAUTH2_KEY,
        'redirect_uri': redirect_uri,
        'scope': 'openid email profile',
        'response_type': 'code',
        'access_type': 'offline',
    }
    from urllib.parse import urlencode
    return redirect(f'{google_auth_url}?{urlencode(params)}')

@api_view(['GET'])
@permission_classes([AllowAny])
def google_callback(request):
    """Handle Google OAuth callback"""
    code = request.GET.get('code')
    
    if not code:
        return redirect(f'{settings.FRONTEND_URL}/signin?error=no_code')
    
    # Exchange code for token
    token_url = 'https://oauth2.googleapis.com/token'
    
    # ✅ FIX: Use reverse() to get the correct redirect_uri
    redirect_uri = request.build_absolute_uri(reverse('google_callback'))
    
    token_data = {
        'code': code,
        'client_id': settings.SOCIAL_AUTH_GOOGLE_OAUTH2_KEY,
        'client_secret': settings.SOCIAL_AUTH_GOOGLE_OAUTH2_SECRET,
        'redirect_uri': redirect_uri,  # ✅ Use the same redirect_uri as google_login
        'grant_type': 'authorization_code',
    }
    
    try:
        token_response = requests.post(token_url, data=token_data)
        token_json = token_response.json()
        
        # Debug: Print the response
        print(f"DEBUG: Token response: {token_json}")
        
        if 'error' in token_json:
            print(f"DEBUG: Error from Google: {token_json['error']}")
            return redirect(f'{settings.FRONTEND_URL}/signin?error={token_json["error"]}')
        
        if 'access_token' not in token_json:
            print(f"DEBUG: No access token in response")
            return redirect(f'{settings.FRONTEND_URL}/signin?error=no_access_token')
        
        # Get user info
        user_info_url = 'https://www.googleapis.com/oauth2/v2/userinfo'
        headers = {'Authorization': f'Bearer {token_json["access_token"]}'}
        user_info_response = requests.get(user_info_url, headers=headers)
        user_info = user_info_response.json()
        
        print(f"DEBUG: User info: {user_info}")
        
        email = user_info.get('email')
        
        if not email:
            return redirect(f'{settings.FRONTEND_URL}/signin?error=no_email')
        
        # Get or create user
        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                'username': email.split('@')[0] + '_google',
                'first_name': user_info.get('given_name', ''),
                'last_name': user_info.get('family_name', ''),
                'avatar': user_info.get('picture', ''),
                'provider': 'google',
                'provider_id': user_info.get('id', ''),
            }
        )
        
        # If user exists but was created with different provider, update it
        if not created and user.provider != 'google':
            user.provider = 'google'
            user.provider_id = user_info.get('id', '')
            user.avatar = user_info.get('picture', user.avatar)
            user.save()
        
        # Generate JWT tokens
        refresh = RefreshToken.for_user(user)
        access_token = str(refresh.access_token)
        refresh_token = str(refresh)
        
        print(f"DEBUG: Successfully created tokens for user: {email}")
        
        # Redirect to frontend with tokens
        return redirect(
            f'{settings.FRONTEND_URL}/auth/callback?access={access_token}&refresh={refresh_token}'
        )
        
    except Exception as e:
        print(f"DEBUG: Exception occurred: {str(e)}")
        return redirect(f'{settings.FRONTEND_URL}/signin?error=server_error')

@api_view(['GET'])
@permission_classes([AllowAny])
def github_login(request):
    """Redirect to GitHub OAuth"""
    github_auth_url = 'https://github.com/login/oauth/authorize'
    params = {
        'client_id': settings.SOCIAL_AUTH_GITHUB_KEY,
        'redirect_uri': request.build_absolute_uri('/api/auth/github/callback'),
        'scope': 'user:email',
    }
    from urllib.parse import urlencode
    return redirect(f'{github_auth_url}?{urlencode(params)}')

@api_view(['GET'])
@permission_classes([AllowAny])
def github_callback(request):
    """Handle GitHub OAuth callback"""
    code = request.GET.get('code')
    
    if not code:
        return redirect(f'{settings.FRONTEND_URL}/signin?error=auth_failed')
    
    # Exchange code for token
    token_url = 'https://github.com/login/oauth/access_token'
    token_data = {
        'client_id': settings.SOCIAL_AUTH_GITHUB_KEY,
        'client_secret': settings.SOCIAL_AUTH_GITHUB_SECRET,
        'code': code,
        'redirect_uri': request.build_absolute_uri('/api/auth/github/callback'),
    }
    headers = {'Accept': 'application/json'}
    
    token_response = requests.post(token_url, data=token_data, headers=headers)
    token_json = token_response.json()
    
    if 'access_token' not in token_json:
        return redirect(f'{settings.FRONTEND_URL}/signin?error=auth_failed')
    
    # Get user info
    user_info_url = 'https://api.github.com/user'
    headers = {'Authorization': f'Bearer {token_json["access_token"]}'}
    user_info_response = requests.get(user_info_url, headers=headers)
    user_info = user_info_response.json()
    
    # Get email (GitHub might not return it in main response)
    email_url = 'https://api.github.com/user/emails'
    email_response = requests.get(email_url, headers=headers)
    emails = email_response.json()
    email = next((e['email'] for e in emails if e['primary']), None)
    
    if not email:
        return redirect(f'{settings.FRONTEND_URL}/signin?error=no_email')
    
    # Get or create user
    name_parts = user_info.get('name', '').split(' ', 1)
    user, created = User.objects.get_or_create(
        email=email,
        defaults={
            'username': user_info.get('login', email.split('@')[0]) + '_github',
            'first_name': name_parts[0] if name_parts else '',
            'last_name': name_parts[1] if len(name_parts) > 1 else '',
            'avatar': user_info.get('avatar_url', ''),
            'provider': 'github',
            'provider_id': str(user_info.get('id', '')),
        }
    )
    
    # Generate JWT tokens
    refresh = RefreshToken.for_user(user)
    access_token = str(refresh.access_token)
    refresh_token = str(refresh)
    
    # Redirect to frontend with tokens
    return redirect(
        f'{settings.FRONTEND_URL}/auth/callback?access={access_token}&refresh={refresh_token}'
    )